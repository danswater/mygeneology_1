// Package access works out who is asking (AD-12, AD-16): it verifies the
// Supabase token, makes the first verified admin-email sign-in the admin
// (E01-REQ-02), invites relatives, and sends sign-in links only to the admin
// email and to invited or signed-in relatives (AD-15).
package access

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/danswater/mygeneology_1/api/internal/access/internal/accessdb"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Role is what the viewer may do.
type Role string

// Roles.
const (
	RoleAdmin    Role = "admin"
	RoleRelative Role = "relative"
)

// Viewer is the signed-in person behind a request. The API works it out from
// the token on every request; it never trusts a viewer named in the request.
type Viewer struct {
	Role       Role
	AuthUserID uuid.UUID
	// ID is the viewer's own row: the relative's id, or the admin's app_admin
	// id. Activity events name their actor by it (AD-9).
	ID uuid.UUID
	// PersonID is the viewer's own person record, if linked.
	PersonID *uuid.UUID
}

// IsAdmin reports whether the viewer is the admin.
func (v Viewer) IsAdmin() bool { return v.Role == RoleAdmin }

// IsRelative reports whether the viewer is an invited or signed-in relative.
func (v Viewer) IsRelative() bool { return v.Role == RoleRelative && v.PersonID != nil }

// IsSelf reports whether personID is the viewer's own person record.
func (v Viewer) IsSelf(personID uuid.UUID) bool { return v.PersonID != nil && *v.PersonID == personID }

// Claims are the verified parts of a Supabase access token.
type Claims struct {
	UserID uuid.UUID
	Email  string
	// SignedInAt is when the session signed in with an emailed link. A
	// relative's sign-in counts only when it came since their access began (S4).
	SignedInAt time.Time
}

// TokenVerifier verifies a Supabase access token.
type TokenVerifier interface {
	Verify(ctx context.Context, token string) (Claims, error)
}

// Service resolves viewers and links the admin to her own person record.
type Service struct {
	pool       *pgxpool.Pool
	q          *accessdb.Queries
	verifier   TokenVerifier
	adminEmail string
}

// NewService builds the access service. adminEmail is ADMIN_EMAIL, set at deployment.
func NewService(pool *pgxpool.Pool, verifier TokenVerifier, adminEmail string) *Service {
	return &Service{pool: pool, q: accessdb.New(pool), verifier: verifier, adminEmail: strings.TrimSpace(adminEmail)}
}

// Viewer verifies the token and returns the viewer. A missing or bad token, or
// a user who is neither the admin nor an invited or signed-in relative, gives
// shared.ErrNotFound (INV-2). The rows are read again on every request, so a
// change of access counts from the next request (AD-16).
func (s *Service) Viewer(ctx context.Context, token string) (Viewer, error) {
	if token == "" {
		return Viewer{}, shared.ErrNotFound
	}
	claims, err := s.verifier.Verify(ctx, token)
	if err != nil {
		return Viewer{}, fmt.Errorf("verify token: %w", shared.ErrNotFound)
	}
	return s.viewerForClaims(ctx, claims)
}

func (s *Service) viewerForClaims(ctx context.Context, claims Claims) (Viewer, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return Viewer{}, shared.DBError("begin viewer", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := s.q.WithTx(tx)

	viewer, found, err := adminByUser(ctx, q, claims.UserID)
	if err != nil {
		return Viewer{}, err
	}
	if !found && s.isAdminEmail(claims.Email) {
		// The first verified sign-in with the admin email becomes the admin.
		// The single-row constraint means two first sign-ins cannot both win.
		err = q.InsertAdmin(ctx, accessdb.InsertAdminParams{AuthUserID: claims.UserID, Email: normalEmail(claims.Email)})
		if err != nil {
			return Viewer{}, shared.DBError("insert app_admin", err)
		}
		viewer, found, err = adminByUser(ctx, q, claims.UserID)
		if err != nil {
			return Viewer{}, err
		}
	}
	if found {
		// The admin may have invited her own person record. Her sign-in signs
		// that invitation in too, so its access card reads signed in.
		err := q.ClaimAdminRelative(ctx, accessdb.ClaimAdminRelativeParams{AuthUserID: claims.UserID, Email: normalEmail(claims.Email)})
		if err != nil {
			return Viewer{}, shared.DBError("claim admin relative", err)
		}
	} else {
		// The admin email stays the admin even when a relative row holds it.
		viewer, found, err = relativeByUser(ctx, q, claims)
		if err != nil {
			return Viewer{}, err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return Viewer{}, shared.DBError("commit viewer", err)
	}
	if !found {
		return Viewer{}, shared.ErrNotFound
	}
	return viewer, nil
}

// relativeByUser finds the relative linked to the token's user, or links an
// invited relative to it on their first verified sign-in (AD-16). Either way
// the sign-in must have begun since the relative's access did (S4).
func relativeByUser(ctx context.Context, q *accessdb.Queries, claims Claims) (Viewer, bool, error) {
	byUser := accessdb.RelativeByAuthUserParams{AuthUserID: claims.UserID, SignedInAt: signedInAt(claims)}
	row, err := q.RelativeByAuthUser(ctx, byUser)
	if errors.Is(err, pgx.ErrNoRows) {
		var claimed accessdb.ClaimRelativeRow
		claimed, err = q.ClaimRelative(ctx, claimParams(claims))
		row = accessdb.RelativeByAuthUserRow(claimed)
	}
	if errors.Is(err, pgx.ErrNoRows) {
		// A request racing this one may have just claimed the row for the
		// same user; this new statement sees that claim.
		row, err = q.RelativeByAuthUser(ctx, byUser)
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return Viewer{}, false, nil
	}
	if err != nil {
		return Viewer{}, false, shared.DBError("select relative", err)
	}
	return Viewer{Role: RoleRelative, AuthUserID: claims.UserID, ID: row.ID, PersonID: &row.PersonID}, true, nil
}

func claimParams(claims Claims) accessdb.ClaimRelativeParams {
	return accessdb.ClaimRelativeParams{
		AuthUserID: claims.UserID,
		Email:      normalEmail(claims.Email),
		SignedInAt: signedInAt(claims),
	}
}

func signedInAt(claims Claims) pgtype.Timestamptz {
	return pgtype.Timestamptz{Time: claims.SignedInAt, Valid: true}
}

// LinkAdminPerson records the admin's own person record. A missing person
// gives shared.ErrNotFound.
func (s *Service) LinkAdminPerson(ctx context.Context, viewer Viewer, personID uuid.UUID) error {
	if !viewer.IsAdmin() {
		return shared.ErrNotFound
	}
	rows, err := s.q.LinkAdminPerson(ctx, accessdb.LinkAdminPersonParams{PersonID: &personID, AuthUserID: viewer.AuthUserID})
	if shared.SQLState(err) == "23503" { // foreign_key_violation: no such person
		return shared.ErrNotFound
	}
	if err != nil {
		return shared.DBError("link admin person", err)
	}
	if rows == 0 {
		return shared.ErrNotFound
	}
	return nil
}

// CountWithAccess counts relatives with access for the Activity page (admin
// only; AD-22): invited or signed in, leaving out the admin.
func (s *Service) CountWithAccess(ctx context.Context, viewer Viewer) (int, error) {
	if !viewer.IsAdmin() {
		return 0, shared.ErrNotFound
	}
	n, err := s.q.CountRelativesWithAccess(ctx)
	if err != nil {
		return 0, shared.DBError("count relatives with access", err)
	}
	return int(n), nil
}

func (s *Service) isAdminEmail(email string) bool {
	return isAdminEmail(s.adminEmail, email)
}

// isAdminEmail reports whether email is the configured admin email, ignoring
// letter case and surrounding spaces. No admin email matches nothing.
func isAdminEmail(adminEmail, email string) bool {
	return adminEmail != "" && strings.EqualFold(strings.TrimSpace(email), adminEmail)
}

// normalEmail is how relative stores an address: trimmed and lower-cased.
func normalEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

func adminByUser(ctx context.Context, q *accessdb.Queries, userID uuid.UUID) (Viewer, bool, error) {
	row, err := q.AdminByUser(ctx, userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return Viewer{}, false, nil
	}
	if err != nil {
		return Viewer{}, false, shared.DBError("select app_admin", err)
	}
	return Viewer{Role: RoleAdmin, AuthUserID: userID, ID: row.ID, PersonID: row.PersonID}, true, nil
}
