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
}

// SignIn answers sign-in requests (E01-REQ-01, AD-15).
type SignIn struct {
	sender     AuthSender
	adminEmail string
	logger     *slog.Logger
	// timeout bounds the send.
	timeout time.Duration
}

// NewSignIn builds the sign-in request handler.
func NewSignIn(sender AuthSender, adminEmail string, logger *slog.Logger) *SignIn {
	return &SignIn{sender: sender, adminEmail: strings.TrimSpace(adminEmail), logger: logger, timeout: 30 * time.Second}
}

// Request sends a sign-in link only when email is the admin email; for any
// other address it sends nothing. The send runs inside the request, bounded by
// a 30 s timeout, because Cloud Run gives no CPU after the reply. The caller
// gives the same 202 either way. requestID is logged on failure; the email never is.
func (s *SignIn) Request(ctx context.Context, requestID, email string) {
	if s.shouldSend(email) {
		s.send(ctx, requestID, strings.TrimSpace(email))
	}
}

func (s *SignIn) shouldSend(email string) bool {
	// Relatives with status invited or active join this rule in story S3.
	return s.adminEmail != "" && strings.EqualFold(strings.TrimSpace(email), s.adminEmail)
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
