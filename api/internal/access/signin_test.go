package access

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"slices"
	"strings"
	"testing"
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
		{name: "invited relative, other case", email: " Peter@Example.TEST", wantInvited: []string{"Peter@Example.TEST"}},
		{name: "uninvited address", email: "stranger@example.test"},
		{name: "empty", email: ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			sender := &fakeSender{}
			relatives := fakeRelatives{emails: map[string]bool{"peter@example.test": true}}
			s := NewSignIn(sender, relatives, "tita.admin@example.test", slog.New(slog.NewJSONHandler(io.Discard, nil)))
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
	s := NewSignIn(sender, fakeRelatives{}, "", slog.New(slog.NewJSONHandler(io.Discard, nil)))
	s.Request(context.Background(), "req-1", "")
	if len(sender.sent) != 0 {
		t.Fatal("sent a link with no admin email configured")
	}
}

func TestSignInCheckFailureSendsNothing(t *testing.T) {
	sender := &fakeSender{}
	relatives := fakeRelatives{emails: map[string]bool{"peter@example.test": true}, err: errors.New("database down")}
	s := NewSignIn(sender, relatives, "tita.admin@example.test", slog.New(slog.NewJSONHandler(io.Discard, nil)))
	s.Request(context.Background(), "req-1", "peter@example.test")
	if len(sender.sent) != 0 || len(sender.invited) != 0 {
		t.Fatal("sent a link when the relative check failed")
	}
}
