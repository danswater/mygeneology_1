// Package analytics records activity events in our own table and counts the
// Activity page's measures from them (AD-9, AD-22). Events carry ids, never
// names, dates, addresses or answers (E01-REQ-39). Every Go package records
// events through Record; the counts of people and relatives come from record
// and access, never from their tables.
package analytics

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/analytics/internal/analyticsdb"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Event names this epic records (AD-9). The Family tree epic adds
// tree_opened and tree_appeared with the same fields.
const (
	EventProfileOpened   = "profile_opened"
	EventProfileAppeared = "profile_appeared"
)

// Devices a load time is reported from (AD-20).
const (
	DevicePhone = "phone"
	DeviceOther = "other"
)

// openNames are the events that count as a relative opening MyGeneology
// (E01-REQ-35); appearNames are the load-time events (E01-REQ-37).
var (
	openNames   = []string{EventProfileOpened}
	appearNames = []string{EventProfileAppeared}
)

// Event is one activity event. Every field is an id, a name, a number or a
// device: nothing else fits (E01-REQ-39).
type Event struct {
	Name string
	// ActorID is the relative's id, or the admin's, behind the event.
	ActorID *uuid.UUID
	// PersonID is the person the event is about.
	PersonID   *uuid.UUID
	DurationMs *int
	Device     string
}

// People counts the people in the family record. record implements it.
type People interface {
	CountShown(ctx context.Context, viewer access.Viewer) (int, error)
}

// Relatives counts relatives with access. access implements it.
type Relatives interface {
	CountWithAccess(ctx context.Context, viewer access.Viewer) (int, error)
}

// Service records events and counts the Activity page's measures.
type Service struct {
	q         *analyticsdb.Queries
	people    People
	relatives Relatives
	now       func() time.Time
}

// NewService builds the analytics service. now is the clock events are
// stamped with and the current month is read from.
func NewService(pool *pgxpool.Pool, people People, relatives Relatives, now func() time.Time) *Service {
	return &Service{q: analyticsdb.New(pool), people: people, relatives: relatives, now: now}
}

// Record stores one event, stamped with the current time.
func (s *Service) Record(ctx context.Context, e Event) error {
	params := analyticsdb.InsertEventParams{
		Name:       e.Name,
		ActorID:    e.ActorID,
		PersonID:   e.PersonID,
		OccurredAt: pgtype.Timestamptz{Time: s.now(), Valid: true},
	}
	if e.DurationMs != nil {
		ms := int32(min(*e.DurationMs, maxDurationMs)) //nolint:gosec // capped just above.
		params.DurationMs = &ms
	}
	if e.Device != "" {
		params.Device = &e.Device
	}
	if err := s.q.InsertEvent(ctx, params); err != nil {
		return shared.DBError("insert activity event", err)
	}
	return nil
}

// maxDurationMs caps a reported load time to what the column holds: an hour
// is far past the 4 s floor, so the 75% load time reads the same.
const maxDurationMs = 3_600_000
