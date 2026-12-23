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
	// minReply is the shortest time a request takes, sent or not, so the
	// reply's timing does not tell who is in the family record (AD-15).
	minReply time.Duration
	// throttle is nil when the limits are off.
	throttle *sendThrottle
}

// SignInLimits shape sign-in requests (AD-15).
type SignInLimits struct {
	// MinReply is the shortest time a request takes, sent or not.
	MinReply time.Duration
	// NoThrottle turns the per-address limits off, for the local end-to-end
	// tests only, which sign in many times a minute.
	NoThrottle bool
}

// NewSignIn builds the sign-in request handler.
func NewSignIn(sender AuthSender, relatives RelativeEmails, adminEmail string, limits SignInLimits, logger *slog.Logger) *SignIn {
	s := &SignIn{
		sender: sender, relatives: relatives, adminEmail: strings.TrimSpace(adminEmail), logger: logger,
		timeout: 30 * time.Second, minReply: limits.MinReply,
	}
	if !limits.NoThrottle {
		s.throttle = newSendThrottle(time.Now)
	}
	return s
}

// Request sends a sign-in link only when email is the admin email or belongs
// to an invited or signed-in relative; for any other address it sends nothing. The send runs inside the request, bounded by
// a 30 s timeout, because Cloud Run gives no CPU after the reply. The caller
// gives the same 202 either way, and every request takes at least minReply so
// its timing tells nothing either. An address that has had too many links
// lately gets nothing more for a while (sendThrottle). requestID is logged on
// failure or throttling; the email never is.
func (s *SignIn) Request(ctx context.Context, requestID, email string) {
	defer s.waitUntil(ctx, time.Now().Add(s.minReply))
	email = normalEmail(email)
	switch {
	case isAdminEmail(s.adminEmail, email):
		// The admin is outside the limit for all addresses, so relatives'
		// addresses can never use up her way back in.
		s.throttled(ctx, requestID, email, false, s.send)
	case s.isRelative(ctx, requestID, email):
		s.throttled(ctx, requestID, email, true, s.sendToRelative)
	}
}

// throttled runs send unless email has had too many links lately. A send that
// fails gives its slot back, so a brief outage does not use up the hour.
func (s *SignIn) throttled(ctx context.Context, requestID, email string, shared bool, send func(ctx context.Context, requestID, email string) bool) {
	if s.throttle == nil {
		send(ctx, requestID, email)
		return
	}
	if !s.throttle.allow(email, shared) {
		s.logger.LogAttrs(ctx, slog.LevelWarn, "sign-in link throttled",
			slog.String("requestId", requestID), slog.String("code", "sign_in_throttled"))
		return
	}
	if !send(ctx, requestID, email) {
		s.throttle.release(email, shared)
	}
}

func (s *SignIn) waitUntil(ctx context.Context, deadline time.Time) {
	wait := time.Until(deadline)
	if wait <= 0 {
		return
	}
	timer := time.NewTimer(wait)
	defer timer.Stop()
	select {
	case <-timer.C:
	case <-ctx.Done():
	}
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

func (s *SignIn) send(ctx context.Context, requestID, email string) bool {
	ctx, cancel := context.WithTimeout(ctx, s.timeout)
	defer cancel()
	// The admin's Supabase user is created on her first request; sign-ups stay off.
	if err := s.sender.EnsureUser(ctx, email); err != nil {
		s.logger.LogAttrs(ctx, slog.LevelError, "sign-in user not created",
			slog.String("requestId", requestID), slog.String("code", "auth_user_failed"))
		return false
	}
	if err := s.sender.SendSignInLink(ctx, email); err != nil {
		s.logger.LogAttrs(ctx, slog.LevelError, "sign-in link not sent",
			slog.String("requestId", requestID), slog.String("code", "sign_in_link_failed"))
		return false
	}
	return true
}

// sendToRelative goes through the invite call: a relative who has not opened
// their invitation is still an unconfirmed Supabase user, whom the sign-in
// link call treats as a new sign-up and refuses while sign-ups are off. The
// invite call resends the invitation to them, and sends the sign-in link to a
// relative who has signed in before.
func (s *SignIn) sendToRelative(ctx context.Context, requestID, email string) bool {
	ctx, cancel := context.WithTimeout(ctx, s.timeout)
	defer cancel()
	if err := s.sender.Invite(ctx, email); err != nil {
		s.logger.LogAttrs(ctx, slog.LevelError, "sign-in link not sent",
			slog.String("requestId", requestID), slog.String("code", "sign_in_link_failed"))
		return false
	}
	return true
}
