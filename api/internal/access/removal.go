package access

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/danswater/mygeneology_1/api/internal/access/internal/accessdb"
	"github.com/danswater/mygeneology_1/api/internal/access/internal/authdb"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// AccessRemoved is the state of a relative whose access the admin removed,
// directly or by hiding them (E01-REQ-08, E01-REQ-23).
const AccessRemoved = "removed"

// SessionEnder signs a Supabase user out everywhere (AD-16). userID is the
// relative's user once they have signed in; email finds one who has not.
type SessionEnder interface {
	EndSessions(ctx context.Context, userID *uuid.UUID, email string) error
}

// Ended names the sign-in whose access a removal ended, so its sessions can be
// ended once the removal is saved. The zero value ends nothing.
type Ended struct {
	personID   uuid.UUID
	authUserID *uuid.UUID
	email      string
}

// Removals ends relatives' access: the admin's Remove access, and hiding a
// person, which record runs in its own transaction (E01-REQ-08, E01-REQ-23).
type Removals struct {
	service  *Service
	sessions SessionEnder
	logger   *slog.Logger
	// timeout bounds ending the sessions, which runs after the request's commit.
	timeout time.Duration
}

// NewRemovals builds the removal service.
func NewRemovals(service *Service, sessions SessionEnder, logger *slog.Logger) *Removals {
	return &Removals{service: service, sessions: sessions, logger: logger, timeout: 10 * time.Second}
}

// EndAccessTx marks personID's relative row removed inside tx. A person
// with no invitation ends nothing. The caller commits tx, then calls
// EndSessions with the result.
func (r *Removals) EndAccessTx(ctx context.Context, tx pgx.Tx, personID uuid.UUID) (Ended, error) {
	return r.endAccess(ctx, r.service.q.WithTx(tx), personID)
}

func (r *Removals) endAccess(ctx context.Context, q *accessdb.Queries, personID uuid.UUID) (Ended, error) {
	if err := q.LockInvitation(ctx, personID); err != nil {
		return Ended{}, shared.DBError("lock invitation", err)
	}
	row, err := q.RemoveRelative(ctx, personID)
	if errors.Is(err, pgx.ErrNoRows) {
		return Ended{}, nil
	}
	if err != nil {
		return Ended{}, shared.DBError("remove relative", err)
	}
	if row.AddressMoved {
		// Another relative now holds the address, and its sessions are theirs.
		return Ended{}, nil
	}
	return Ended{personID: personID, authUserID: row.AuthUserID, email: row.Email}, nil
}

// EndSessions signs the removed relative out everywhere (AD-16). The removal
// is already saved, so every next request is refused whatever happens here;
// a failure is logged, not returned. The admin's own sign-in is never ended:
// hiding her own person record or removing its access leaves her the admin.
// It outlives the request: a caller that hangs up after the commit still
// gets its relative signed out.
func (r *Removals) EndSessions(ctx context.Context, ended Ended) {
	if ended.email == "" {
		return
	}
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), r.timeout)
	defer cancel()
	isAdmin, err := r.isAdmin(ctx, ended)
	if err != nil {
		r.logFailure(ctx, ended, "admin check failed")
		return
	}
	if isAdmin {
		return
	}
	if err := r.sessions.EndSessions(ctx, ended.authUserID, ended.email); err != nil {
		r.logFailure(ctx, ended, "sessions not ended")
	}
}

func (r *Removals) isAdmin(ctx context.Context, ended Ended) (bool, error) {
	if r.service.isAdminEmail(ended.email) {
		return true, nil
	}
	if ended.authUserID == nil {
		return false, nil
	}
	isAdmin, err := r.service.q.IsAdminUser(ctx, *ended.authUserID)
	if err != nil {
		return false, shared.DBError("select app_admin", err)
	}
	return isAdmin, nil
}

func (r *Removals) logFailure(ctx context.Context, ended Ended, msg string) {
	r.logger.LogAttrs(ctx, slog.LevelError, msg,
		slog.String("personId", ended.personID.String()), slog.String("code", "sessions_not_ended"))
}

// AuthSessions ends sessions by deleting them from Supabase Auth's own tables,
// since Supabase Auth has no admin call for it (owner decision, 2026-12-24).
// Their refresh tokens go with them; an access token already handed out
// expires within the hour, and access refuses it on every request anyway.
type AuthSessions struct {
	q *authdb.Queries
}

// NewAuthSessions builds the session ender on the Supabase database.
func NewAuthSessions(pool *pgxpool.Pool) *AuthSessions {
	return &AuthSessions{q: authdb.New(pool)}
}

// EndSessions deletes every session of the user, found by id or by email.
func (a *AuthSessions) EndSessions(ctx context.Context, userID *uuid.UUID, email string) error {
	if _, err := a.q.DeleteAuthSessions(ctx, authdb.DeleteAuthSessionsParams{AuthUserID: userID, Email: normalEmail(email)}); err != nil {
		return fmt.Errorf("delete auth sessions: %w", err)
	}
	return nil
}
