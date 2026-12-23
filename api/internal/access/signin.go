package access

import (
	"context"
	"log/slog"
	"strings"
	"time"
)

// AuthSender asks Supabase Auth to create users and email sign-in links.
type AuthSender interface {
	EnsureUser(ctx context.Context, email string) error
	SendSignInLink(ctx context.Context, email string) error
	Inviter
}

// RelativeEmails says whether an address belongs to an invited or signed-in relative.
type RelativeEmails interface {
	CanSignIn(ctx context.Context, email string) (bool, error)
}

// SignIn answers sign-in requests (E01-REQ-01, E01-REQ-03, AD-15).
type SignIn struct {
	sender     AuthSender
	relatives  RelativeEmails
	adminEmail string
	logger     *slog.Logger
	// timeout bounds the send.
	timeout time.Duration
}

// NewSignIn builds the sign-in request handler.
func NewSignIn(sender AuthSender, relatives RelativeEmails, adminEmail string, logger *slog.Logger) *SignIn {
	return &SignIn{sender: sender, relatives: relatives, adminEmail: strings.TrimSpace(adminEmail), logger: logger, timeout: 30 * time.Second}
}

// Request sends a sign-in link only when email is the admin email or belongs
// to an invited or signed-in relative; for any other address it sends nothing. The send runs inside the request, bounded by
// a 30 s timeout, because Cloud Run gives no CPU after the reply. The caller
// gives the same 202 either way. requestID is logged on failure; the email never is.
func (s *SignIn) Request(ctx context.Context, requestID, email string) {
	email = strings.TrimSpace(email)
	switch {
	case s.isAdminEmail(email):
		s.send(ctx, requestID, email)
	case s.isRelative(ctx, requestID, email):
		s.sendToRelative(ctx, requestID, email)
	}
}

func (s *SignIn) isAdminEmail(email string) bool {
	return s.adminEmail != "" && strings.EqualFold(email, s.adminEmail)
}

func (s *SignIn) isRelative(ctx context.Context, requestID, email string) bool {
	if email == "" {
		return false
	}
	ok, err := s.relatives.CanSignIn(ctx, email)
	if err != nil {
		// Still the same reply; the caller cannot tell (AD-15).
		s.logger.LogAttrs(ctx, slog.LevelError, "sign-in check failed",
			slog.String("requestId", requestID), slog.String("code", "sign_in_check_failed"))
		return false
	}
	return ok
}

func (s *SignIn) send(ctx context.Context, requestID, email string) {
	ctx, cancel := context.WithTimeout(ctx, s.timeout)
	defer cancel()
	// The admin's Supabase user is created on her first request; sign-ups stay off.
	if err := s.sender.EnsureUser(ctx, email); err != nil {
		s.logger.LogAttrs(ctx, slog.LevelError, "sign-in user not created",
			slog.String("requestId", requestID), slog.String("code", "auth_user_failed"))
		return
	}
	if err := s.sender.SendSignInLink(ctx, email); err != nil {
		s.logger.LogAttrs(ctx, slog.LevelError, "sign-in link not sent",
			slog.String("requestId", requestID), slog.String("code", "sign_in_link_failed"))
	}
}

// sendToRelative goes through the invite call: a relative who has not opened
// their invitation is still an unconfirmed Supabase user, whom the sign-in
// link call treats as a new sign-up and refuses while sign-ups are off. The
// invite call resends the invitation to them, and sends the sign-in link to a
// relative who has signed in before.
func (s *SignIn) sendToRelative(ctx context.Context, requestID, email string) {
	ctx, cancel := context.WithTimeout(ctx, s.timeout)
	defer cancel()
	if err := s.sender.Invite(ctx, email); err != nil {
		s.logger.LogAttrs(ctx, slog.LevelError, "sign-in link not sent",
			slog.String("requestId", requestID), slog.String("code", "sign_in_link_failed"))
	}
}
