package analytics

import (
	"context"
	"slices"
	"time"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/analytics/internal/analyticsdb"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// manila is Philippine time, UTC+8 all year: the Philippines keeps no
// daylight saving time, so a fixed zone needs no time zone database.
var manila = time.FixedZone("Asia/Manila", 8*60*60)

// Activity is this month's measures, counted at read time (AD-22).
type Activity struct {
	// Month is the current month in Philippine time, such as "2026-12".
	Month               string
	PeopleCount         int
	RelativesWithAccess int
	RelativesCameBack   int
	// PhoneAppearP75Ms is nil when no relative opened a profile on a phone this month.
	PhoneAppearP75Ms *int
	// AnyActivity reports whether any relative has ever caused an event.
	AnyActivity bool
}

// Activity counts this month's measures for the admin (E01-REQ-33 to
// E01-REQ-38). Anyone else is not_found. A month runs on Philippine time.
func (s *Service) Activity(ctx context.Context, viewer access.Viewer) (Activity, error) {
	if !viewer.IsAdmin() {
		return Activity{}, shared.ErrNotFound
	}
	start, end := monthOf(s.now())
	out := Activity{Month: start.Format("2006-01")}
	var err error
	if out.PeopleCount, err = s.people.CountShown(ctx, viewer); err != nil {
		return Activity{}, err
	}
	if out.RelativesWithAccess, err = s.relatives.CountWithAccess(ctx, viewer); err != nil {
		return Activity{}, err
	}
	monthStart := pgtype.Timestamptz{Time: start, Valid: true}
	monthEnd := pgtype.Timestamptz{Time: end, Valid: true}
	cameBack, err := s.q.CountOpeners(ctx, analyticsdb.CountOpenersParams{Names: openNames, MonthStart: monthStart, MonthEnd: monthEnd})
	if err != nil {
		return Activity{}, shared.DBError("count openers", err)
	}
	out.RelativesCameBack = int(cameBack)
	durations, err := s.q.PhoneDurations(ctx, analyticsdb.PhoneDurationsParams{Names: appearNames, AdminID: viewer.ID, MonthStart: monthStart, MonthEnd: monthEnd})
	if err != nil {
		return Activity{}, shared.DBError("select phone durations", err)
	}
	if p75, ok := percentile75(durations); ok {
		out.PhoneAppearP75Ms = &p75
	}
	if out.AnyActivity, err = s.q.AnyRelativeEvent(ctx, viewer.ID); err != nil {
		return Activity{}, shared.DBError("select any relative event", err)
	}
	return out, nil
}

// monthOf returns the start of now's calendar month in Philippine time and
// the start of the next one.
func monthOf(now time.Time) (start, end time.Time) {
	local := now.In(manila)
	start = time.Date(local.Year(), local.Month(), 1, 0, 0, 0, 0, manila)
	return start, start.AddDate(0, 1, 0)
}

// percentile75 is the nearest-rank 75th percentile: the smallest duration
// that at least 3 in 4 of the durations meet. No durations give false.
func percentile75(durations []int32) (int, bool) {
	if len(durations) == 0 {
		return 0, false
	}
	sorted := slices.Clone(durations)
	slices.Sort(sorted)
	// The rank is ceil(0.75 × n), counted from 1.
	rank := (3*len(sorted) + 3) / 4
	return int(sorted[rank-1]), true
}
