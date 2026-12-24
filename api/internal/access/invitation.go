package access

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/danswater/mygeneology_1/api/internal/access/internal/accessdb"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Access states, as the admin sees them on Invite and access.
const (
	AccessNone    = "none"
	AccessInvited = "invited"
	AccessActive  = "active"
)

// Access is one person's access state.
type Access struct {
	Status    string
	Email     string
	InvitedAt *time.Time
	// LastOpenedAt is the relative's latest profile open, if any (S5).
	LastOpenedAt *time.Time
}

// Opens tells access when a relative last opened MyGeneology, for the access
// card. analytics implements it; access cannot import analytics.
type Opens interface {
	// LastOpened returns the latest open event caused by the relative with
	// relativeID, or nil when there is none.
	LastOpened(ctx context.Context, relativeID uuid.UUID) (*time.Time, error)
}

// Inviter emails invitations through Supabase Auth (AD-15).
type Inviter interface {
	// Invite emails an invitation with a sign-in link to email.
	Invite(ctx context.Context, email string) error
}

// People tells access whether a person exists and counts as living after the
// 110-year rule. record implements it; access cannot import record.
type People interface {
	// Living returns shared.ErrNotFound for a missing or hidden person.
	Living(ctx context.Context, viewer Viewer, personID uuid.UUID) (bool, error)
	// Known returns shared.ErrNotFound for a missing person; a hidden one is known.
	Known(ctx context.Context, viewer Viewer, personID uuid.UUID) error
}

// Invitations lets the admin invite a person, read their access and remove it.
type Invitations struct {
	service  *Service
	people   People
	inviter  Inviter
	removals *Removals
	opens    Opens
	logger   *slog.Logger
	// timeout bounds the send, which runs inside the request.
	timeout time.Duration
}

// NewInvitations builds the invitation service.
func NewInvitations(service *Service, people People, inviter Inviter, removals *Removals, opens Opens, logger *slog.Logger) *Invitations {
	return &Invitations{service: service, people: people, inviter: inviter, removals: removals, opens: opens, logger: logger, timeout: 30 * time.Second}
}

// Invite saves personID's email address as an invitation and emails it
// (E01-REQ-04). Only a person who counts as living may be invited (E01-OQ-5);
// anyone else gives invalid_field naming id. The address of another relative
// who is invited or signed in gives email_in_use naming that person
// (E01-REQ-05); a removed relative's address is free. The same address
// resends, keeping the start of access; a new address replaces the old one,
// which then signs in no more. Inviting a removed relative, with either
// address, invites them again: only a sign-in made after this invitation gives
// access (S4). A hidden person is not_found. A failed send keeps the
// invitation and gives email_not_sent, so the admin can try again (E01-REQ-06).
func (i *Invitations) Invite(ctx context.Context, viewer Viewer, personID uuid.UUID, email string) (Access, error) {
	if !viewer.IsAdmin() {
		return Access{}, shared.ErrNotFound
	}
	email = normalEmail(email)
	if email == "" {
		return Access{}, shared.InvalidField("email", "Enter an email address.")
	}
	living, err := i.people.Living(ctx, viewer, personID)
	if err != nil {
		return Access{}, err
	}
	if !living {
		return Access{}, shared.InvalidField("id", "Only a living person can be invited.")
	}
	if err := i.save(ctx, viewer, personID, email); err != nil {
		return Access{}, err
	}
	// A removal that waited for this invitation's lock may have ended it
	// again: then no link goes out. A hidden person is not_found; a plain
	// Remove access leaves the person shown, with access removed.
	saved, err := i.Access(ctx, viewer, personID)
	if err != nil {
		return Access{}, err
	}
	if saved.Status == AccessRemoved {
		if _, err := i.people.Living(ctx, viewer, personID); err != nil {
			return Access{}, err
		}
		return saved, nil
	}
	if err := i.send(ctx, personID, email); err != nil {
		return Access{}, err
	}
	return i.Access(ctx, viewer, personID)
}

// Access returns personID's access state (admin only), hidden people
// included, so a hidden relative reads removed, with when the relative last
// opened MyGeneology. A missing person is not_found.
func (i *Invitations) Access(ctx context.Context, viewer Viewer, personID uuid.UUID) (Access, error) {
	if !viewer.IsAdmin() {
		return Access{}, shared.ErrNotFound
	}
	if err := i.people.Known(ctx, viewer, personID); err != nil {
		return Access{}, err
	}
	row, err := i.service.q.RelativeByPerson(ctx, personID)
	if errors.Is(err, pgx.ErrNoRows) {
		return Access{Status: AccessNone}, nil
	}
	if err != nil {
		return Access{}, shared.DBError("select relative", err)
	}
	out := Access{Status: row.Status, Email: row.Email}
	if row.InvitedAt.Valid {
		at := row.InvitedAt.Time.UTC()
		out.InvitedAt = &at
	}
	if out.LastOpenedAt, err = i.opens.LastOpened(ctx, row.ID); err != nil {
		return Access{}, err
	}
	return out, nil
}

// Remove ends personID's access (admin only; E01-REQ-08): their next request
// is refused and their sessions end everywhere (AD-16); the profile and the
// relative row stay, so a new invitation gives access again. A person with no
// invitation changes nothing; a missing person is not_found.
func (i *Invitations) Remove(ctx context.Context, viewer Viewer, personID uuid.UUID) error {
	if !viewer.IsAdmin() {
		return shared.ErrNotFound
	}
	if err := i.people.Known(ctx, viewer, personID); err != nil {
		return err
	}
	tx, err := i.service.pool.Begin(ctx)
	if err != nil {
		return shared.DBError("begin removal", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	ended, err := i.removals.EndAccessTx(ctx, tx, personID)
	if err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return shared.DBError("commit removal", err)
	}
	i.removals.EndSessions(ctx, ended)
	return nil
}

// CanSignIn reports whether email belongs to an invited or signed-in relative (AD-15).
func (i *Invitations) CanSignIn(ctx context.Context, email string) (bool, error) {
	ok, err := i.service.q.CanSignIn(ctx, normalEmail(email))
	if err != nil {
		return false, shared.DBError("select relative email", err)
	}
	return ok, nil
}

func (i *Invitations) save(ctx context.Context, viewer Viewer, personID uuid.UUID, email string) error {
	tx, err := i.service.pool.Begin(ctx)
	if err != nil {
		return shared.DBError("begin invitation", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := i.service.q.WithTx(tx)
	if err := q.LockInvitation(ctx, personID); err != nil {
		return shared.DBError("lock invitation", err)
	}
	// A hide takes the same lock before it hides the person, until it
	// commits. A hide that took it first shows here; one that waits for it
	// comes after this invitation, and ends it in turn (AD-16).
	if living, err := i.people.Living(ctx, viewer, personID); err != nil {
		return err
	} else if !living {
		return shared.InvalidField("id", "Only a living person can be invited.")
	}

	holder, err := q.EmailHolder(ctx, email)
	switch {
	case err == nil && holder != personID:
		return emailInUse(holder)
	case err != nil && !errors.Is(err, pgx.ErrNoRows):
		return shared.DBError("select relative email", err)
	}
	// A removed relative's address is free (00005), and so is its user.
	if err := q.ReleaseRemovedAddress(ctx, accessdb.ReleaseRemovedAddressParams{Email: email, PersonID: personID}); err != nil {
		return shared.DBError("release removed address", err)
	}
	current, err := q.RelativeByPerson(ctx, personID)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		err = q.InsertRelative(ctx, accessdb.InsertRelativeParams{PersonID: personID, Email: email})
	case err != nil:
		return shared.DBError("select relative", err)
	case current.Email == email && current.Status != AccessRemoved:
		err = q.TouchInvitation(ctx, personID)
	default:
		// A new address, or a removed relative invited again: the old sign-in
		// is unlinked and the relative is invited afresh.
		err = q.ReplaceRelativeEmail(ctx, accessdb.ReplaceRelativeEmailParams{PersonID: personID, Email: email})
	}
	if shared.SQLState(err) == "23505" { // unique_violation: another invitation took the address first
		return i.holderError(ctx, email)
	}
	if shared.SQLState(err) == "23503" { // foreign_key_violation: no such person
		return shared.ErrNotFound
	}
	if err != nil {
		return shared.DBError("save relative", err)
	}
	if err := tx.Commit(ctx); err != nil {
		return shared.DBError("commit invitation", err)
	}
	return nil
}

func (i *Invitations) holderError(ctx context.Context, email string) error {
	holder, err := i.service.q.EmailHolder(ctx, email)
	if err != nil {
		return shared.DBError("select relative email", err)
	}
	return emailInUse(holder)
}

func (i *Invitations) send(ctx context.Context, personID uuid.UUID, email string) error {
	ctx, cancel := context.WithTimeout(ctx, i.timeout)
	defer cancel()
	if err := i.inviter.Invite(ctx, email); err != nil {
		i.logger.LogAttrs(ctx, slog.LevelError, "invitation not sent",
			slog.String("personId", personID.String()), slog.String("code", shared.CodeEmailNotSent))
		return &shared.Error{
			Status:  http.StatusBadGateway,
			Code:    shared.CodeEmailNotSent,
			Message: "The invitation email could not be sent. The email address is saved.",
		}
	}
	return nil
}

func emailInUse(holder uuid.UUID) error {
	return &shared.Error{
		Status:  http.StatusConflict,
		Code:    shared.CodeEmailInUse,
		Message: "Another relative already uses this email address.",
		Details: map[string]any{"personId": holder.String()},
	}
}
