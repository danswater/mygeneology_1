package record

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// AccessEnder ends a hidden person's access as a relative (E01-REQ-23, AD-16).
// access implements it; record cannot read or write relatives itself.
type AccessEnder interface {
	// EndAccessTx marks the person's relative row removed inside tx.
	EndAccessTx(ctx context.Context, tx pgx.Tx, personID uuid.UUID) (access.Ended, error)
	// EndSessions signs the removed relative out everywhere, once tx is committed.
	EndSessions(ctx context.Context, ended access.Ended)
}

// HiddenPerson is one person on the admin's hidden list.
type HiddenPerson struct {
	ID        uuid.UUID
	Name      string
	BirthYear *int
	HiddenAt  time.Time
}

// Hide hides a person (E01-REQ-22, AD-19): it sets hidden_at and keeps every
// field, the photo and the family links. From then on record leaves the
// person out of every read but the hidden list, for every viewer, the admin
// included. A relative's access ends in the same transaction and their
// sessions end after it (E01-REQ-23). Hiding a hidden person changes nothing.
// The admin may hide her own person record and stays the admin.
func (s *Service) Hide(ctx context.Context, viewer access.Viewer, id uuid.UUID) error {
	if !viewer.IsAdmin() {
		return shared.ErrNotFound
	}
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return shared.DBError("begin hide", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := s.q.WithTx(tx)
	// Link writes take the same lock, so none links or changes the person's
	// links while the hide commits (AD-19).
	if err := q.LockLinks(ctx, linkLockKey); err != nil {
		return shared.DBError("lock links", err)
	}
	// Access ends first: it takes the invitation lock before the person is
	// hidden, so an invitation either commits before this hide starts or
	// waits and finds the person hidden (AD-16).
	ended, err := s.access.EndAccessTx(ctx, tx, id)
	if err != nil {
		return err
	}
	rows, err := q.HidePerson(ctx, id)
	if err != nil {
		return shared.DBError("hide person", err)
	}
	if rows == 0 {
		return shared.ErrNotFound
	}
	if err := tx.Commit(ctx); err != nil {
		return shared.DBError("commit hide", err)
	}
	s.access.EndSessions(ctx, ended)
	return nil
}

// Restore shows a hidden person again with their family links (E01-REQ-24).
// A relative's access stays removed until the admin invites them again
// (E01-REQ-25). Restoring a shown person changes nothing.
func (s *Service) Restore(ctx context.Context, viewer access.Viewer, id uuid.UUID) error {
	if !viewer.IsAdmin() {
		return shared.ErrNotFound
	}
	rows, err := s.q.RestorePerson(ctx, id)
	if err != nil {
		return shared.DBError("restore person", err)
	}
	if rows == 0 {
		return shared.ErrNotFound
	}
	return nil
}

// Hidden lists hidden people, most recently hidden first (admin only).
func (s *Service) Hidden(ctx context.Context, viewer access.Viewer) ([]HiddenPerson, error) {
	if !viewer.IsAdmin() {
		return nil, shared.ErrNotFound
	}
	rows, err := s.q.HiddenPeople(ctx)
	if err != nil {
		return nil, shared.DBError("select hidden people", err)
	}
	out := make([]HiddenPerson, 0, len(rows))
	for _, r := range rows {
		h := HiddenPerson{
			ID:       r.ID,
			Name:     FullName(r.FirstName, deref(r.MiddleName), deref(r.LastName)),
			HiddenAt: r.HiddenAt.Time.UTC(),
		}
		if r.BirthYear != nil {
			year := int(*r.BirthYear)
			h.BirthYear = &year
		}
		out = append(out, h)
	}
	return out, nil
}

// Known reports whether a person exists, hidden or shown (admin only), for
// the access card; a missing person is shared.ErrNotFound.
func (s *Service) Known(ctx context.Context, viewer access.Viewer, id uuid.UUID) error {
	if !viewer.IsAdmin() {
		return shared.ErrNotFound
	}
	known, err := s.q.PersonKnown(ctx, id)
	if err != nil {
		return shared.DBError("select person known", err)
	}
	if !known {
		return shared.ErrNotFound
	}
	return nil
}

// Shown reports whether a person is in the record and not hidden. The viewer's
// own person record counts as none while it is hidden, so the admin who hid
// her own record lands on Welcome, not on a page she cannot open.
func (s *Service) Shown(ctx context.Context, id uuid.UUID) (bool, error) {
	shown, err := s.q.PersonExists(ctx, id)
	if err != nil {
		return false, shared.DBError("select person shown", err)
	}
	return shown, nil
}

// CountShown counts the people in the family record, hidden people left out
// (admin only; E01-REQ-34, AD-22).
func (s *Service) CountShown(ctx context.Context, viewer access.Viewer) (int, error) {
	if !viewer.IsAdmin() {
		return 0, shared.ErrNotFound
	}
	n, err := s.q.CountShownPeople(ctx)
	if err != nil {
		return 0, shared.DBError("count shown people", err)
	}
	return int(n), nil
}
