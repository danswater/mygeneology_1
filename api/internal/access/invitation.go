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
}

// Inviter emails invitations through Supabase Auth (AD-15).
type Inviter interface {
	// Invite emails an invitation with a sign-in link to email.
	Invite(ctx context.Context, email string) error
}

// People tells access whether a person exists and counts as living after the
// 110-year rule. record implements it; access cannot import record.
type People interface {
	// Living returns shared.ErrNotFound for a missing person.
	Living(ctx context.Context, viewer Viewer, personID uuid.UUID) (bool, error)
}

// Invitations lets the admin invite a person and read their access.
type Invitations struct {
	service *Service
	people  People
	inviter Inviter
	logger  *slog.Logger
	// timeout bounds the send, which runs inside the request.
	timeout time.Duration
}

// NewInvitations builds the invitation service.
func NewInvitations(service *Service, people People, inviter Inviter, logger *slog.Logger) *Invitations {
	return &Invitations{service: service, people: people, inviter: inviter, logger: logger, timeout: 30 * time.Second}
}

// Invite saves personID's email address as an invitation and emails it
// (E01-REQ-04). Only a person who counts as living may be invited (E01-OQ-5);
// anyone else gives invalid_field naming id. Another relative's address gives email_in_use naming that person
// (E01-REQ-05). The same address resends; a new address replaces the old one,
// which then signs in no more. A failed send keeps the invitation and gives
// email_not_sent, so the admin can try again (E01-REQ-06).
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
	if err := i.save(ctx, personID, email); err != nil {
		return Access{}, err
	}
	if err := i.send(ctx, personID, email); err != nil {
		return Access{}, err
	}
	return i.Access(ctx, viewer, personID)
}

// Access returns personID's access state (admin only). A missing person is not_found.
func (i *Invitations) Access(ctx context.Context, viewer Viewer, personID uuid.UUID) (Access, error) {
	if !viewer.IsAdmin() {
		return Access{}, shared.ErrNotFound
	}
	if _, err := i.people.Living(ctx, viewer, personID); err != nil {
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
	return out, nil
}

// CanSignIn reports whether email belongs to an invited or signed-in relative (AD-15).
func (i *Invitations) CanSignIn(ctx context.Context, email string) (bool, error) {
	ok, err := i.service.q.CanSignIn(ctx, normalEmail(email))
	if err != nil {
		return false, shared.DBError("select relative email", err)
	}
	return ok, nil
}

func (i *Invitations) save(ctx context.Context, personID uuid.UUID, email string) error {
	tx, err := i.service.pool.Begin(ctx)
	if err != nil {
		return shared.DBError("begin invitation", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := i.service.q.WithTx(tx)
	if err := q.LockInvitation(ctx, personID); err != nil {
		return shared.DBError("lock invitation", err)
	}

	holder, err := q.EmailHolder(ctx, email)
	switch {
	case err == nil && holder != personID:
		return emailInUse(holder)
	case err != nil && !errors.Is(err, pgx.ErrNoRows):
		return shared.DBError("select relative email", err)
	}
	current, err := q.RelativeByPerson(ctx, personID)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		err = q.InsertRelative(ctx, accessdb.InsertRelativeParams{PersonID: personID, Email: email})
	case err != nil:
		return shared.DBError("select relative", err)
	case current.Email == email:
		err = q.TouchInvitation(ctx, personID)
	default:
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
