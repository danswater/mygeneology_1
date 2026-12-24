package httpapi_test

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"reflect"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// relativeToken is a fresh Supabase user signing in with email.
func relativeToken(email string) string {
	return uuid.NewString() + "|" + email
}

func (h *harness) person(body map[string]any) string {
	h.t.Helper()
	r := h.do(http.MethodPost, "/people", h.admin, body)
	if r.status != http.StatusCreated {
		h.t.Fatalf("create %v: %d %v", body["firstName"], r.status, r.body)
	}
	id, _ := r.body["id"].(string)
	return id
}

func (h *harness) invite(personID, email string) reply {
	h.t.Helper()
	return h.do(http.MethodPut, "/people/"+personID+"/invitation", h.admin, map[string]any{"email": email})
}

func (h *harness) accessOf(personID string) reply {
	h.t.Helper()
	return h.do(http.MethodGet, "/people/"+personID+"/access", h.admin, nil)
}

func TestInviteFromAProfile(t *testing.T) {
	h := newHarness(t)
	peter := h.person(map[string]any{"firstName": "Peter", "livingStatus": "living"})

	if r := h.accessOf(peter); r.status != 200 || !reflect.DeepEqual(r.body, map[string]any{"status": "none"}) {
		t.Fatalf("access before invitation: %d %v, want only status none", r.status, r.body)
	}
	r := h.invite(peter, "peter@example.test")
	if r.status != 200 || r.body["status"] != "invited" || r.body["email"] != "peter@example.test" || r.body["invitedAt"] == nil {
		t.Fatalf("invite: %d %v, want 200 invited with email and date", r.status, r.body)
	}
	if got := h.inviter.sentTo(); !reflect.DeepEqual(got, []string{"peter@example.test"}) {
		t.Fatalf("invitations sent = %v, want one to peter@example.test", got)
	}
	if r := h.accessOf(peter); r.body["status"] != "invited" || r.body["email"] != "peter@example.test" {
		t.Fatalf("access after invitation: %v", r.body)
	}
	// The generated email type refuses a malformed address while the body is read.
	if r := h.invite(peter, "not-an-email"); r.status != 422 || r.code() != shared.CodeInvalidField {
		t.Fatalf("invite a malformed address: %d %v, want 422 invalid_field", r.status, r.body)
	}
	if got := h.inviter.sentTo(); len(got) != 1 {
		t.Fatalf("sent = %v after a malformed address, want only Peter's first invitation", got)
	}
	if r := h.invite(uuid.NewString(), "nobody@example.test"); r.status != 404 || r.code() != shared.CodeNotFound {
		t.Fatalf("invite a missing person: %d %s, want 404 not_found", r.status, r.code())
	}
	if r := h.accessOf(uuid.NewString()); r.status != 404 {
		t.Fatalf("access of a missing person: %d, want 404", r.status)
	}
}

func TestInviteLivingPeopleOnly(t *testing.T) {
	h := newHarness(t)
	tests := []struct {
		name string
		body map[string]any
	}{
		{name: "deceased", body: map[string]any{"firstName": "Ando", "death": map[string]any{"year": 1990, "about": false}}},
		{name: "E01-REQ-27 unknown status, born more than 110 years ago", body: map[string]any{"firstName": "Rosa", "livingStatus": "unknown", "birth": map[string]any{"year": 1910, "about": false}}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			id := h.person(tt.body)
			r := h.invite(id, "someone@example.test")
			if r.status != 422 || r.code() != shared.CodeInvalidField || r.details()["field"] != "id" {
				t.Fatalf("invite: %d %v, want 422 invalid_field naming id", r.status, r.body)
			}
		})
	}
	if h.count("relative") != 0 || len(h.inviter.sentTo()) != 0 {
		t.Fatal("a refused invitation saved a relative or sent an email")
	}
	// E01-REQ-26: unknown status and no birth year counts as living.
	lito := h.person(map[string]any{"firstName": "Lito", "livingStatus": "unknown"})
	if r := h.invite(lito, "lito@example.test"); r.status != 200 {
		t.Fatalf("invite unknown status, no birth year: %d %v, want 200", r.status, r.body)
	}
}

func TestEmailAlreadyHeld(t *testing.T) {
	h := newHarness(t)
	grace := h.person(map[string]any{"firstName": "Grace", "livingStatus": "living"})
	mia := h.person(map[string]any{"firstName": "Mia", "livingStatus": "living"})
	if r := h.invite(grace, "grace@example.test"); r.status != 200 {
		t.Fatalf("invite Grace: %d %v", r.status, r.body)
	}
	r := h.invite(mia, "GRACE@example.test")
	if r.status != 409 || r.code() != shared.CodeEmailInUse || r.details()["personId"] != grace {
		t.Fatalf("invite Mia with Grace's address: %d %v, want 409 email_in_use naming Grace", r.status, r.body)
	}
	if h.count("relative") != 1 || len(h.inviter.sentTo()) != 1 {
		t.Fatal("the refused invitation saved a row or sent an email")
	}
	// Same address, any case: Grace again is a resend, not a second row.
	if r := h.invite(grace, "  Grace@Example.TEST "); r.status != 200 || r.body["email"] != "grace@example.test" {
		t.Fatalf("re-invite Grace in another case: %d %v", r.status, r.body)
	}
	if h.count("relative") != 1 || len(h.inviter.sentTo()) != 2 {
		t.Fatalf("rows = %d, sent = %v; want one row and a resend", h.count("relative"), h.inviter.sentTo())
	}
}

func TestEmailNotSent(t *testing.T) {
	h := newHarness(t)
	peter := h.person(map[string]any{"firstName": "Peter", "livingStatus": "living"})
	h.inviter.setFail(true)
	r := h.invite(peter, "peter@example.test")
	if r.status != 502 || r.code() != shared.CodeEmailNotSent {
		t.Fatalf("invite with a failing sender: %d %v, want 502 email_not_sent", r.status, r.body)
	}
	if r := h.accessOf(peter); r.body["status"] != "invited" || r.body["email"] != "peter@example.test" {
		t.Fatalf("access after a failed send: %v, want the invitation kept", r.body)
	}
	h.inviter.setFail(false)
	if r := h.invite(peter, "peter@example.test"); r.status != 200 {
		t.Fatalf("try again: %d %v, want 200", r.status, r.body)
	}
	if got := h.inviter.sentTo(); !reflect.DeepEqual(got, []string{"peter@example.test"}) {
		t.Fatalf("sent = %v, want one email after Try again", got)
	}
}

func TestRelativeSignsIn(t *testing.T) {
	h := newHarness(t)
	peter := h.person(map[string]any{"firstName": "Peter", "livingStatus": "living"})
	h.invite(peter, "peter@example.test")

	token := relativeToken("Peter@Example.test")
	r := h.do(http.MethodGet, "/me", token, nil)
	if r.status != 200 || !reflect.DeepEqual(r.body, map[string]any{"role": "relative", "personId": peter}) {
		t.Fatalf("first sign-in: %d %v, want role relative and Peter's id", r.status, r.body)
	}
	if r := h.accessOf(peter); r.body["status"] != "active" {
		t.Fatalf("access after first sign-in: %v, want active", r.body)
	}
	if r := h.do(http.MethodGet, "/me", token, nil); r.body["personId"] != peter {
		t.Fatalf("second request: %v", r.body)
	}
	// Another Supabase user with the same address cannot take Peter's row.
	if r := h.do(http.MethodGet, "/me", relativeToken("peter@example.test"), nil); r.status != 404 {
		t.Fatalf("a second user with Peter's address: %d, want 404", r.status)
	}

	// Same address resends and keeps him signed in.
	sent := len(h.inviter.sentTo())
	if r := h.invite(peter, "peter@example.test"); r.status != 200 || r.body["status"] != "active" {
		t.Fatalf("resend to a signed-in relative: %d %v, want 200 active", r.status, r.body)
	}
	if got := h.inviter.sentTo(); len(got) != sent+1 || got[len(got)-1] != "peter@example.test" {
		t.Fatalf("sent = %v after the resend, want one more email to Peter", got)
	}
	if r := h.do(http.MethodGet, "/me", token, nil); r.status != 200 {
		t.Fatalf("session after a resend: %d, want 200", r.status)
	}

	// A new address replaces the old one and ends the old session.
	if r := h.invite(peter, "peter.new@example.test"); r.status != 200 || r.body["status"] != "invited" || r.body["email"] != "peter.new@example.test" {
		t.Fatalf("new address: %d %v, want 200 invited with the new address", r.status, r.body)
	}
	if r := h.do(http.MethodGet, "/me", token, nil); r.status != 404 {
		t.Fatalf("old session after the address changed: %d, want 404", r.status)
	}
	if r := h.do(http.MethodGet, "/people/"+peter, token, nil); r.status != 404 {
		t.Fatalf("old session reading Peter: %d, want 404", r.status)
	}
	if r := h.do(http.MethodGet, "/me", relativeToken("peter.new@example.test"), nil); r.body["personId"] != peter {
		t.Fatalf("new address signs in: %v, want Peter's id", r.body)
	}
}

func TestAdminMayInviteHerself(t *testing.T) {
	h := newHarness(t)
	me := h.person(map[string]any{"firstName": "Maria", "livingStatus": "living"})
	h.do(http.MethodPut, "/me/person", h.admin, map[string]any{"personId": me})
	// She signed in two days before she invites herself; a refresh keeps that time.
	old := signedInAt(h.admin, time.Now().Add(-48*time.Hour))
	if r := h.do(http.MethodPut, "/people/"+me+"/invitation", old, map[string]any{"email": adminEmail}); r.status != 200 {
		t.Fatalf("admin invites herself: %d %v, want 200", r.status, r.body)
	}
	if r := h.do(http.MethodGet, "/me", old, nil); r.body["role"] != "admin" {
		t.Fatalf("admin after inviting herself: %v, want role admin", r.body)
	}
	// Her sign-in signs her own invitation in, so its access card reads signed in.
	if r := h.do(http.MethodGet, "/people/"+me+"/access", old, nil); r.body["status"] != "active" {
		t.Fatalf("access of the admin's own record after she signs in: %v, want active", r.body)
	}
}

// Two invitations for one person at once both succeed: the second is a resend
// or replaces the address, never a refusal naming the person or a 500.
func TestConcurrentInvitationsForOnePerson(t *testing.T) {
	tests := []struct {
		name   string
		emails []string
	}{
		{name: "same address", emails: []string{"peter", "peter"}},
		{name: "different addresses", emails: []string{"peter", "peter.work"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h := newHarness(t)
			for range 5 {
				peter := h.person(map[string]any{"firstName": "Peter", "livingStatus": "living"})
				var wg sync.WaitGroup
				replies := make(chan reply, len(tt.emails))
				run := uuid.NewString()
				for _, local := range tt.emails {
					wg.Go(func() { replies <- h.invite(peter, local+"."+run+"@example.test") })
				}
				wg.Wait()
				close(replies)
				for r := range replies {
					if r.status != 200 {
						t.Fatalf("concurrent invitation: %d %v, want 200", r.status, r.body)
					}
				}
			}
			if h.count("relative") != 5 {
				t.Fatalf("relative rows = %d, want one per person", h.count("relative"))
			}
		})
	}
}

// Two invitations of one address for different people at once: one wins and
// the other is refused naming the winner (E01-REQ-05).
func TestConcurrentInvitationsForOneAddress(t *testing.T) {
	h := newHarness(t)
	for range 5 {
		grace := h.person(map[string]any{"firstName": "Grace", "livingStatus": "living"})
		mia := h.person(map[string]any{"firstName": "Mia", "livingStatus": "living"})
		email := uuid.NewString() + "@example.test"
		var wg sync.WaitGroup
		replies := make(chan struct {
			person string
			r      reply
		}, 2)
		for _, id := range []string{grace, mia} {
			wg.Go(func() {
				replies <- struct {
					person string
					r      reply
				}{id, h.invite(id, email)}
			})
		}
		wg.Wait()
		close(replies)
		var winner, refused string
		var refusal reply
		for got := range replies {
			switch got.r.status {
			case 200:
				winner = got.person
			case 409:
				refused, refusal = got.person, got.r
			default:
				t.Fatalf("invite: %d %v, want 200 or 409", got.r.status, got.r.body)
			}
		}
		if winner == "" || refused == "" || refusal.code() != shared.CodeEmailInUse || refusal.details()["personId"] != winner {
			t.Fatalf("winner %q, refused %q with %v; want one 200 and one 409 naming the winner", winner, refused, refusal.body)
		}
	}
}

// A relative's first two requests at once both find him, though only one of
// them links his Supabase user.
func TestConcurrentFirstSignInsOfARelative(t *testing.T) {
	h := newHarness(t)
	for range 5 {
		peter := h.person(map[string]any{"firstName": "Peter", "livingStatus": "living"})
		email := uuid.NewString() + "@example.test"
		h.invite(peter, email)
		token := relativeToken(email)
		var wg sync.WaitGroup
		replies := make(chan reply, 4)
		for range 4 {
			wg.Go(func() { replies <- h.do(http.MethodGet, "/me", token, nil) })
		}
		wg.Wait()
		close(replies)
		for r := range replies {
			if r.status != 200 || r.body["personId"] != peter {
				t.Fatalf("concurrent first sign-in: %d %v, want 200 with Peter's id", r.status, r.body)
			}
		}
	}
}

func TestRelativeCannotUseAdminCalls(t *testing.T) {
	h := newHarness(t)
	peter := h.person(map[string]any{"firstName": "Peter", "livingStatus": "living"})
	lola := h.person(map[string]any{"firstName": "Remedios", "livingStatus": "living"})
	h.invite(peter, "peter@example.test")
	token := relativeToken("peter@example.test")
	h.do(http.MethodGet, "/me", token, nil)

	calls := []struct {
		method, path string
		body         any
	}{
		{http.MethodPost, "/people", map[string]any{"firstName": "Someone"}},
		{http.MethodPatch, "/people/" + lola, map[string]any{"firstName": "Changed"}},
		{http.MethodPatch, "/people/" + peter, map[string]any{"firstName": "Changed"}},
		{http.MethodPost, "/parent-links", map[string]any{"parentId": lola, "childId": peter, "kind": "biological"}},
		{http.MethodPost, "/spouse-links", map[string]any{"personId": lola, "spouseId": peter, "status": "current"}},
		{http.MethodPut, "/people/" + lola + "/invitation", map[string]any{"email": "lola@example.test"}},
		{http.MethodGet, "/people/" + lola + "/access", nil},
		{http.MethodPut, "/me/person", map[string]any{"personId": lola}},
		{http.MethodDelete, "/people/" + lola + "/photo", nil},
	}
	for _, c := range calls {
		if r := h.do(c.method, c.path, token, c.body); r.status != 404 || r.code() != shared.CodeNotFound {
			t.Errorf("%s %s: %d %v, want 404 not_found", c.method, c.path, r.status, r.body)
		}
	}
	if h.count("person") != 2 || h.count("relative") != 1 || h.count("parent_link") != 0 || h.count("spouse_link") != 0 {
		t.Fatal("a relative's admin call changed the record")
	}
	if r := h.do(http.MethodGet, "/people/"+lola, h.admin, nil); r.body["firstName"] != "Remedios" {
		t.Fatalf("Lola after the relative's PATCH: %v", r.body["firstName"])
	}
}

func TestStrangerSeesNothing(t *testing.T) {
	h := newHarness(t)
	lola := h.person(map[string]any{"firstName": "Remedios", "livingStatus": "living"})
	stranger := relativeToken("stranger@example.test")
	for _, path := range []string{"/me", "/people/" + lola} {
		if r := h.do(http.MethodGet, path, stranger, nil); r.status != 404 || r.code() != shared.CodeNotFound {
			t.Fatalf("stranger %s: %d %v, want 404 not_found", path, r.status, r.body)
		}
	}
}

func TestSignInLinksForRelatives(t *testing.T) {
	h := newHarness(t)
	peter := h.person(map[string]any{"firstName": "Peter", "livingStatus": "living"})
	h.invite(peter, "peter@example.test")
	sender := &recordingSender{}
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	signIn := access.NewSignIn(sender, access.NewInvitations(h.viewers, h.record, h.inviter, access.NewRemovals(h.viewers, h.sessions, logger), h.events, logger), adminEmail, access.SignInLimits{}, logger)

	for _, email := range []string{"peter@example.test", "stranger@example.test"} {
		signIn.Request(context.Background(), "req", email)
	}
	if !reflect.DeepEqual(sender.sent, []string{"peter@example.test"}) {
		t.Fatalf("links sent = %v, want only Peter's", sender.sent)
	}
	// After his address is replaced, the old address gets no link.
	h.invite(peter, "peter.new@example.test")
	sender.sent = nil
	signIn.Request(context.Background(), "req", "peter@example.test")
	signIn.Request(context.Background(), "req", "peter.new@example.test")
	if !reflect.DeepEqual(sender.sent, []string{"peter.new@example.test"}) {
		t.Fatalf("links sent = %v, want only the new address", sender.sent)
	}
}

// recordingSender records every address a link went to, by either call.
type recordingSender struct{ sent []string }

func (*recordingSender) EnsureUser(context.Context, string) error { return nil }

func (r *recordingSender) SendSignInLink(_ context.Context, email string) error {
	r.sent = append(r.sent, email)
	return nil
}

func (r *recordingSender) Invite(_ context.Context, email string) error {
	r.sent = append(r.sent, email)
	return nil
}
