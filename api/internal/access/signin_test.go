package access

import (
	"context"
	"io"
	"log/slog"
	"testing"
)

type fakeSender struct {
	ensured, sent []string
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
	tests := []struct {
		name     string
		email    string
		wantSent bool
	}{
		{name: "admin email", email: "tita.admin@example.test", wantSent: true},
		{name: "admin email, other case and spaces", email: "  Tita.Admin@Example.TEST ", wantSent: true},
		{name: "another address", email: "peter@example.test", wantSent: false},
		{name: "empty", email: "", wantSent: false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			sender := &fakeSender{}
			s := NewSignIn(sender, "tita.admin@example.test", slog.New(slog.NewJSONHandler(io.Discard, nil)))
			s.Request(context.Background(), "req-1", tt.email)
			if got := len(sender.sent) == 1 && len(sender.ensured) == 1; got != tt.wantSent {
				t.Fatalf("sent = %v, ensured = %v; want sent %v", sender.sent, sender.ensured, tt.wantSent)
			}
		})
	}
}

func TestSignInWithoutAdminEmailSendsNothing(t *testing.T) {
	sender := &fakeSender{}
	s := NewSignIn(sender, "", slog.New(slog.NewJSONHandler(io.Discard, nil)))
	s.Request(context.Background(), "req-1", "")
	if len(sender.sent) != 0 {
		t.Fatal("sent a link with no admin email configured")
	}
}
