package analytics

import (
	"context"
	"time"

	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/analytics/internal/analyticsdb"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Appeared is a load-time report from the web service (AD-20).
type Appeared struct {
	PersonID   uuid.UUID
	DurationMs int
	Device     string
}

// ProfileOpened records that a relative opened personID's profile
// (E01-REQ-35). The admin's opens are not counted, so nothing is recorded
// for her or for anyone without access.
func (s *Service) ProfileOpened(ctx context.Context, viewer access.Viewer, personID uuid.UUID) error {
	if !viewer.IsRelative() {
		return nil
	}
	return s.Record(ctx, Event{Name: EventProfileOpened, ActorID: &viewer.ID, PersonID: &personID})
}

// ProfileAppeared records how long a profile took to appear for the viewer
// (E01-REQ-37), the admin's loads included; the 75% load time leaves hers
// out. A caller with no access is not_found; a negative duration or an
// unknown device is invalid_field. Either way nothing is recorded.
func (s *Service) ProfileAppeared(ctx context.Context, viewer access.Viewer, in Appeared) error {
	if !viewer.IsAdmin() && !viewer.IsRelative() {
		return shared.ErrNotFound
	}
	if in.DurationMs < 0 {
		return shared.InvalidField("durationMs", "Check this value.")
	}
	if in.Device != DevicePhone && in.Device != DeviceOther {
		return shared.InvalidField("device", "Check this value.")
	}
	return s.Record(ctx, Event{Name: EventProfileAppeared, ActorID: &viewer.ID, PersonID: &in.PersonID, DurationMs: &in.DurationMs, Device: in.Device})
}

// LastOpened returns when the relative with relativeID last opened a
// profile, or nil when they never have, for the admin's access card.
func (s *Service) LastOpened(ctx context.Context, relativeID uuid.UUID) (*time.Time, error) {
	at, err := s.q.LastOpened(ctx, analyticsdb.LastOpenedParams{ActorID: relativeID, Names: openNames})
	if err != nil {
		return nil, shared.DBError("select last opened", err)
	}
	if !at.Valid {
		return nil, nil
	}
	t := at.Time.UTC()
	return &t, nil
}
