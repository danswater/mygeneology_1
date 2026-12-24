package httpapi_test

import (
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

func TestRemoveAccess(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	peterUser := strings.Split(f.peterToken, "|")[0]

	// E01-REQ-08, AD-16: refused from the next request, signed out everywhere.
	mustStatus(t, h.do(http.MethodDelete, "/people/"+f.grace+"/access", h.admin, nil), http.StatusNoContent)
	mustStatus(t, h.do(http.MethodDelete, "/people/"+f.peter+"/access", h.admin, nil), http.StatusNoContent)
	ended := h.sessions.endedFor()
	if len(ended) != 2 {
		t.Fatalf("sessions ended = %+v, want Grace's and Peter's", ended)
	}
	// Grace never signed in, so her user is found by address.
	if ended[0].userID != nil || ended[0].email != "grace@example.com" {
		t.Fatalf("Grace's sign-out = %+v, want by address", ended[0])
	}
	if ended[1].userID == nil || ended[1].userID.String() != peterUser {
		t.Fatalf("Peter's sign-out = %+v, want his user", ended[1])
	}
	for _, path := range []string{"/people/" + f.medy, "/people/" + f.peter, "/me", "/people?name=Lola"} {
		if r := h.do(http.MethodGet, path, f.peterToken, nil); r.status != 404 || r.code() != shared.CodeNotFound {
			t.Fatalf("removed Peter %s: %d %v, want 404 not_found", path, r.status, r.body)
		}
	}
	if r := h.do(http.MethodGet, "/me", f.graceToken, nil); r.status != 404 {
		t.Fatalf("removed Grace's first sign-in: %d, want 404", r.status)
	}
	for _, id := range []string{f.peter, f.grace} {
		if r := h.accessOf(id); r.body["status"] != access.AccessRemoved {
			t.Fatalf("access of %s = %v, want removed", id, r.body)
		}
	}
	// The profile stays.
	if r := h.do(http.MethodGet, "/people/"+f.peter, h.admin, nil); r.status != 200 {
		t.Fatalf("Peter's profile after removal: %d, want 200", r.status)
	}
	// Removing again, or someone never invited, changes nothing.
	mustStatus(t, h.do(http.MethodDelete, "/people/"+f.peter+"/access", h.admin, nil), http.StatusNoContent)
	mustStatus(t, h.do(http.MethodDelete, "/people/"+f.mia+"/access", h.admin, nil), http.StatusNoContent)
	if r := h.accessOf(f.mia); r.body["status"] != access.AccessNone {
		t.Fatalf("Mia's access = %v, want none", r.body)
	}
	if r := h.do(http.MethodDelete, "/people/"+uuid.NewString()+"/access", h.admin, nil); r.status != 404 {
		t.Fatalf("remove a missing person's access: %d, want 404", r.status)
	}
}

func TestInviteARemovedRelativeAgain(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	mustStatus(t, h.do(http.MethodDelete, "/people/"+f.peter+"/access", h.admin, nil), http.StatusNoContent)
	mustStatus(t, h.do(http.MethodDelete, "/people/"+f.grace+"/access", h.admin, nil), http.StatusNoContent)
	// Peter's session from before the removal, as a refresh would still carry it.
	oldSession := signedInAt(f.peterToken, time.Now().Add(-time.Minute))

	// Arch — Invite again: same address or another, the status is invited.
	for _, c := range []struct{ id, email string }{{f.peter, "peter@example.com"}, {f.grace, "grace.new@example.com"}} {
		r := h.invite(c.id, c.email)
		if r.status != 200 || r.body["status"] != access.AccessInvited || r.body["email"] != c.email {
			t.Fatalf("invite %s again: %d %v, want 200 invited", c.email, r.status, r.body)
		}
	}
	// Arch — Fresh sign-in after re-invite: the old session stays refused.
	if r := h.do(http.MethodGet, "/me", oldSession, nil); r.status != 404 {
		t.Fatalf("Peter's old session after the new invitation: %d %v, want 404", r.status, r.body)
	}
	if r := h.accessOf(f.peter); r.body["status"] != access.AccessInvited {
		t.Fatalf("access after the old session tried: %v, want still invited", r.body)
	}
	// Supabase keeps one user per address, so his new sign-in is the same user.
	fresh := signedInAt(f.peterToken, time.Now().Add(time.Second))
	me := h.do(http.MethodGet, "/me", fresh, nil)
	if me.status != 200 || me.body["personId"] != f.peter {
		t.Fatalf("Peter's new sign-in: %d %v, want his own record", me.status, me.body)
	}
	if r := h.accessOf(f.peter); r.body["status"] != access.AccessActive {
		t.Fatalf("access after the new sign-in: %v, want active", r.body)
	}
	if r := h.do(http.MethodGet, "/me", oldSession, nil); r.status != 404 {
		t.Fatalf("Peter's old session after his new sign-in: %d, want 404", r.status)
	}
	// A resend does not move the start of access: his new sign-in still counts.
	mustStatus(t, h.invite(f.peter, "peter@example.com"), http.StatusOK)
	if r := h.do(http.MethodGet, "/me", fresh, nil); r.status != 200 {
		t.Fatalf("Peter's new sign-in after a resend: %d, want 200", r.status)
	}
}

// AD-16: the removal is saved before the sessions end, so a failure to end
// them leaves the relative refused and the admin told it worked.
func TestRemoveAccessWhenSessionsCannotEnd(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	h.sessions.setFail(true)

	mustStatus(t, h.do(http.MethodDelete, "/people/"+f.peter+"/access", h.admin, nil), http.StatusNoContent)
	mustStatus(t, h.hide(f.grace), http.StatusNoContent)
	for _, id := range []string{f.peter, f.grace} {
		if r := h.accessOf(id); r.body["status"] != access.AccessRemoved {
			t.Fatalf("access of %s = %v, want removed", id, r.body)
		}
	}
	if r := h.do(http.MethodGet, "/me", f.peterToken, nil); r.status != 404 || r.code() != shared.CodeNotFound {
		t.Fatalf("removed Peter's /me: %d %v, want 404 not_found", r.status, r.body)
	}
	if r := h.do(http.MethodGet, "/me", f.graceToken, nil); r.status != 404 {
		t.Fatalf("hidden Grace's first sign-in: %d, want 404", r.status)
	}
}

// A removed relative's address is free: the admin may invite another person
// with it, and the one Supabase user behind it signs in as that person.
func TestARemovedRelativesAddressIsFree(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	mustStatus(t, h.hide(f.peter), http.StatusNoContent)

	r := h.invite(f.mia, "peter@example.com")
	if r.status != 200 || r.body["status"] != access.AccessInvited {
		t.Fatalf("invite Mia with hidden Peter's address: %d %v, want 200 invited", r.status, r.body)
	}
	fresh := signedInAt(f.peterToken, time.Now().Add(time.Second))
	if me := h.do(http.MethodGet, "/me", fresh, nil); me.status != 200 || me.body["personId"] != f.mia {
		t.Fatalf("sign-in with the address: %d %v, want Mia's record", me.status, me.body)
	}
	// Removing Peter again leaves Mia's sessions alone.
	before := len(h.sessions.endedFor())
	mustStatus(t, h.do(http.MethodDelete, "/people/"+f.peter+"/access", h.admin, nil), http.StatusNoContent)
	if ended := h.sessions.endedFor(); len(ended) != before {
		t.Fatalf("sessions ended = %+v, want none for the address Mia holds now", ended[before:])
	}
	if me := h.do(http.MethodGet, "/me", fresh, nil); me.status != 200 {
		t.Fatalf("Mia after Peter's second removal: %d, want 200", me.status)
	}
	// Now Mia holds it, so Peter can't have it back.
	mustStatus(t, h.restore(f.peter), http.StatusNoContent)
	if r := h.invite(f.peter, "peter@example.com"); r.status != 409 || r.code() != shared.CodeEmailInUse || r.details()["personId"] != f.mia {
		t.Fatalf("invite Peter with Mia's address: %d %v, want 409 email_in_use naming Mia", r.status, r.body)
	}
}
