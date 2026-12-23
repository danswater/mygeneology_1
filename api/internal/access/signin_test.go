package access

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"slices"
	"strings"
	"testing"
	"time"
)

// fakeRelatives knows invited or signed-in relatives by lower-case address.
type fakeRelatives struct {
	emails map[string]bool
	err    error
}

func (f fakeRelatives) CanSignIn(_ context.Context, email string) (bool, error) {
	return f.emails[strings.ToLower(strings.TrimSpace(email))], f.err
}

type fakeSender struct {
	ensured, sent, invited []string
}

func (f *fakeSender) Invite(_ context.Context, email string) error {
	f.invited = append(f.invited, email)
	return nil
}

func (f *fakeSender) EnsureUser(_ context.Context, email string) error {
	f.ensured = append(f.ensured, email)
	return nil
}

func (f *fakeSender) SendSignInLink(_ context.Context, email string) error {
	f.sent = append(f.sent, email)
	return nil
}

func TestSignInRequest(t *testing.T) {
	// The admin gets a sign-in link to a user created on her first request.
	// A relative goes through the invite call, which also reaches a relative
	// who has not opened their invitation yet (an unconfirmed Supabase user).
	tests := []struct {
		name        string
		email       string
		wantLink    bool
		wantInvited []string
	}{
		{name: "admin email", email: "tita.admin@example.test", wantLink: true},
		{name: "admin email, other case and spaces", email: "  Tita.Admin@Example.TEST ", wantLink: true},
		{name: "invited relative", email: "peter@example.test", wantInvited: []string{"peter@example.test"}},
		{name: "invited relative, other case", email: " Peter@Example.TEST", wantInvited: []string{"peter@example.test"}},
		{name: "uninvited address", email: "stranger@example.test"},
		{name: "empty", email: ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			sender := &fakeSender{}
			relatives := fakeRelatives{emails: map[string]bool{"peter@example.test": true}}
			s := NewSignIn(sender, relatives, "tita.admin@example.test", SignInLimits{}, slog.New(slog.NewJSONHandler(io.Discard, nil)))
			s.Request(context.Background(), "req-1", tt.email)
			if got := len(sender.sent) == 1 && len(sender.ensured) == 1; got != tt.wantLink {
				t.Fatalf("sent = %v, ensured = %v; want a sign-in link %v", sender.sent, sender.ensured, tt.wantLink)
			}
			if !slices.Equal(sender.invited, tt.wantInvited) {
				t.Fatalf("invited = %v, want %v", sender.invited, tt.wantInvited)
			}
		})
	}
}

func TestSignInWithoutAdminEmailSendsNothing(t *testing.T) {
	sender := &fakeSender{}
	s := NewSignIn(sender, fakeRelatives{}, "", SignInLimits{}, slog.New(slog.NewJSONHandler(io.Discard, nil)))
	s.Request(context.Background(), "req-1", "")
	if len(sender.sent) != 0 {
		t.Fatal("sent a link with no admin email configured")
	}
}

func TestSignInCheckFailureSendsNothing(t *testing.T) {
	sender := &fakeSender{}
	relatives := fakeRelatives{emails: map[string]bool{"peter@example.test": true}, err: errors.New("database down")}
	s := NewSignIn(sender, relatives, "tita.admin@example.test", SignInLimits{}, slog.New(slog.NewJSONHandler(io.Discard, nil)))
	s.Request(context.Background(), "req-1", "peter@example.test")
	if len(sender.sent) != 0 || len(sender.invited) != 0 {
		t.Fatal("sent a link when the relative check failed")
	}
}

func TestSignInThrottle(t *testing.T) {
	start := time.Date(2026, 12, 24, 9, 0, 0, 0, time.UTC)
	tests := []struct {
		name  string
		sends []time.Duration // after start, all to peter
		other int             // sends to other addresses before peter's last one
		admin bool            // peter's address is not shared, like the admin's
		want  bool            // whether peter's last send is allowed
	}{
		{name: "first link", sends: []time.Duration{0}, want: true},
		{name: "second within a minute", sends: []time.Duration{0, 30 * time.Second}, want: false},
		{name: "second after a minute", sends: []time.Duration{0, time.Minute}, want: true},
		{name: "sixth within the hour", sends: []time.Duration{0, 2 * time.Minute, 4 * time.Minute, 6 * time.Minute, 8 * time.Minute, 10 * time.Minute}, want: false},
		{name: "sixth once the first is an hour old", sends: []time.Duration{0, 2 * time.Minute, 4 * time.Minute, 6 * time.Minute, 8 * time.Minute, 61 * time.Minute}, want: true},
		{name: "over the limit for all addresses", sends: []time.Duration{0}, other: throttleAll, want: false},
		{name: "the admin is outside the limit for all addresses", sends: []time.Duration{0}, other: throttleAll, admin: true, want: true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			now := start
			throttle := newSendThrottle(func() time.Time { return now })
			for i := range tt.other {
				throttle.allow(fmt.Sprintf("relative%d@example.test", i), true)
			}
			var got bool
			for _, after := range tt.sends {
				now = start.Add(after)
				got = throttle.allow("peter@example.test", !tt.admin)
			}
			if got != tt.want {
				t.Fatalf("last send allowed = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestSignInThrottledRequestSendsNothing(t *testing.T) {
	sender := &fakeSender{}
	relatives := fakeRelatives{emails: map[string]bool{"peter@example.test": true}}
	s := NewSignIn(sender, relatives, "tita.admin@example.test", SignInLimits{}, slog.New(slog.NewJSONHandler(io.Discard, nil)))
	for range 3 {
		s.Request(context.Background(), "req-1", "Peter@Example.test")
		s.Request(context.Background(), "req-1", "tita.admin@example.test")
	}
	if len(sender.invited) != 1 || len(sender.sent) != 1 {
		t.Fatalf("invited = %v, sent = %v; want one each within a minute", sender.invited, sender.sent)
	}
}

// AD-15: a request takes at least MinReply whether it sends or not.
func TestSignInMinReply(t *testing.T) {
	sender := &fakeSender{}
	relatives := fakeRelatives{emails: map[string]bool{"peter@example.test": true}}
	s := NewSignIn(sender, relatives, "tita.admin@example.test", SignInLimits{MinReply: 50 * time.Millisecond}, slog.New(slog.NewJSONHandler(io.Discard, nil)))
	for _, email := range []string{"peter@example.test", "stranger@example.test"} {
		start := time.Now()
		s.Request(context.Background(), "req-1", email)
		if took := time.Since(start); took < 50*time.Millisecond {
			t.Fatalf("request for %s took %v, want at least 50ms", email, took)
		}
	}
}

// A failed send gives its slot back, so asking again straight away works.
func TestSignInFailedSendIsNotCounted(t *testing.T) {
	sender := &failingSender{fail: true}
	relatives := fakeRelatives{emails: map[string]bool{"peter@example.test": true}}
	s := NewSignIn(sender, relatives, "tita.admin@example.test", SignInLimits{}, slog.New(slog.NewJSONHandler(io.Discard, nil)))
	s.Request(context.Background(), "req-1", "peter@example.test")
	s.Request(context.Background(), "req-1", "tita.admin@example.test")
	sender.fail = false
	s.Request(context.Background(), "req-1", "peter@example.test")
	s.Request(context.Background(), "req-1", "tita.admin@example.test")
	if !slices.Equal(sender.invited, []string{"peter@example.test"}) || !slices.Equal(sender.sent, []string{"tita.admin@example.test"}) {
		t.Fatalf("invited = %v, sent = %v; want one each after the failures", sender.invited, sender.sent)
	}
	if got := len(s.throttle.all); got != 1 {
		t.Fatalf("shared count = %d, want 1 (Peter only; the admin is not shared)", got)
	}
}

// failingSender fails every send while fail is set, recording only successes.
type failingSender struct {
	fail          bool
	sent, invited []string
}

func (f *failingSender) Invite(_ context.Context, email string) error {
	if f.fail {
		return errors.New("smtp refused")
	}
	f.invited = append(f.invited, email)
	return nil
}

func (f *failingSender) EnsureUser(context.Context, string) error { return nil }

func (f *failingSender) SendSignInLink(_ context.Context, email string) error {
	if f.fail {
		return errors.New("smtp refused")
	}
	f.sent = append(f.sent, email)
	return nil
}
