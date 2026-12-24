package httpapi_test

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"reflect"
	"slices"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// The S4 test family (story 1.4, Verification). Lolo Ando and Lola Medy are
// Richard's parents; Richard and Ana are Peter's and Mia's. Peter has signed
// in; Grace is invited. A duplicate Richard Reyes, born 1969 too, is Ana's
// former husband. Tita Marie is the admin's own person record.
type s4Family struct {
	marie, ando, medy, richard, ana, peter, mia, grace, luz, duplicate string
	peterToken, graceToken                                             string
}

func newS4Family(h *harness) s4Family {
	h.t.Helper()
	year := func(y int) map[string]any { return map[string]any{"year": y, "about": false} }
	f := s4Family{
		marie: h.person(map[string]any{"firstName": "Marie", "nickname": "Tita Marie", "sex": "female", "livingStatus": "living", "birth": year(1958)}),
		ando: h.person(map[string]any{
			"firstName": "Fernando", "lastName": "Reyes", "nickname": "Lolo Ando", "sex": "male",
			"birth": year(1915), "death": year(1990),
		}),
		medy: h.person(map[string]any{
			"firstName": "Remedios", "middleName": "Cruz", "lastName": "Reyes", "nickname": "Lola Medy",
			"sex": "female", "livingStatus": "living", "birth": year(1941),
		}),
		richard: h.person(map[string]any{"firstName": "Richard", "lastName": "Reyes", "sex": "male", "livingStatus": "living", "birth": year(1969)}),
		ana:     h.person(map[string]any{"firstName": "Ana", "sex": "female", "livingStatus": "living", "birth": year(1972)}),
		peter:   h.person(map[string]any{"firstName": "Peter", "lastName": "Reyes", "sex": "male", "livingStatus": "living", "birth": year(1998)}),
		mia:     h.person(map[string]any{"firstName": "Mia", "lastName": "Reyes", "sex": "female", "livingStatus": "living", "birth": year(2001)}),
		grace:   h.person(map[string]any{"firstName": "Grace", "sex": "female", "livingStatus": "living"}),
		luz:     h.person(map[string]any{"firstName": "Luz", "lastName": "Peña", "nickname": "Tita Luz", "sex": "female", "livingStatus": "living", "birth": year(1960)}),
	}
	dup := h.do(http.MethodPost, "/people", h.admin, map[string]any{
		"firstName": "Richard", "lastName": "Reyes", "sex": "male", "livingStatus": "living", "birth": year(1969),
		"acknowledgeWarnings": true,
	})
	mustStatus(h.t, dup, http.StatusCreated)
	f.duplicate, _ = dup.body["id"].(string)

	mustStatus(h.t, h.do(http.MethodPut, "/me/person", h.admin, map[string]any{"personId": f.marie}), http.StatusNoContent)
	mustStatus(h.t, h.linkParent(f.ando, f.richard, "biological"), http.StatusCreated)
	mustStatus(h.t, h.linkParent(f.medy, f.richard, "biological"), http.StatusCreated)
	for _, child := range []string{f.peter, f.mia} {
		mustStatus(h.t, h.linkParent(f.richard, child, "biological"), http.StatusCreated)
		mustStatus(h.t, h.linkParent(f.ana, child, "biological"), http.StatusCreated)
	}
	mustStatus(h.t, h.linkSpouse(f.ana, f.duplicate, "former"), http.StatusCreated)

	mustStatus(h.t, h.invite(f.peter, "peter@example.com"), http.StatusOK)
	mustStatus(h.t, h.invite(f.grace, "grace@example.com"), http.StatusOK)
	f.peterToken = relativeToken("peter@example.com")
	mustStatus(h.t, h.do(http.MethodGet, "/me", f.peterToken, nil), http.StatusOK)
	f.graceToken = relativeToken("grace@example.com")
	return f
}

func (h *harness) hide(id string) reply {
	h.t.Helper()
	return h.do(http.MethodPost, "/people/"+id+"/hide", h.admin, nil)
}

func (h *harness) restore(id string) reply {
	h.t.Helper()
	return h.do(http.MethodPost, "/people/"+id+"/restore", h.admin, nil)
}

// searchIDs returns the ids a search finds for token.
func (h *harness) searchIDs(name, token string) []string {
	h.t.Helper()
	r := h.doList(http.MethodGet, "/people?name="+url.QueryEscape(name), token)
	if r.status != http.StatusOK {
		h.t.Fatalf("search %q: %d", name, r.status)
	}
	ids := make([]string, 0, len(r.items))
	for _, item := range r.items {
		ids = append(ids, fmt.Sprint(item["id"]))
	}
	return ids
}

func familyIDs(family []kin) []string {
	out := make([]string, 0, len(family))
	for _, k := range family {
		out = append(out, k.id)
	}
	return out
}

// familyAs reads a person's Family card as token sees it.
func (h *harness) familyAs(id, token string) []kin {
	h.t.Helper()
	r := h.do(http.MethodGet, "/people/"+id, token, nil)
	if r.status != http.StatusOK {
		h.t.Fatalf("get %s: %d %v", id, r.status, r.body)
	}
	items, _ := r.body["family"].([]any)
	out := make([]kin, 0, len(items))
	for _, item := range items {
		m, _ := item.(map[string]any)
		k := kin{}
		k.id, _ = m["id"].(string)
		k.name, _ = m["displayName"].(string)
		k.relation, _ = m["relation"].(string)
		k.kind, _ = m["kind"].(string)
		out = append(out, k)
	}
	return out
}

func TestHideAndRestore(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	jpeg, err := os.ReadFile("../record/testdata/rotated-gps.jpg")
	if err != nil {
		t.Fatal(err)
	}
	mustStatus(t, h.upload("/people/"+f.duplicate+"/photo", h.admin, "dup.jpg", jpeg), http.StatusOK)
	before := h.do(http.MethodGet, "/people/"+f.duplicate, h.admin, nil)
	mustStatus(t, before, http.StatusOK)

	if got := h.searchIDs("Richard", h.admin); len(got) != 2 {
		t.Fatalf("search Richard before hiding = %v, want both", got)
	}
	// E01-REQ-22, AD-19: hidden from search, the Family card and the picker, for everyone.
	mustStatus(t, h.hide(f.duplicate), http.StatusNoContent)
	for _, viewer := range []struct{ name, token string }{{"admin", h.admin}, {"Peter", f.peterToken}} {
		t.Run(viewer.name, func(t *testing.T) {
			if got := h.searchIDs("Richard", viewer.token); !reflect.DeepEqual(got, []string{f.richard}) {
				t.Fatalf("search Richard = %v, want only the real Richard", got)
			}
			if slices.Contains(familyIDs(h.familyAs(f.ana, viewer.token)), f.duplicate) {
				t.Fatal("Ana's Family card still lists the hidden former husband")
			}
			// Decision — Hidden page: the profile is not_found, the admin included.
			if r := h.do(http.MethodGet, "/people/"+f.duplicate, viewer.token, nil); r.status != 404 || r.code() != shared.CodeNotFound {
				t.Fatalf("hidden profile: %d %v, want 404 not_found", r.status, r.body)
			}
		})
	}
	// The hidden person can't be changed, linked or given a photo while hidden.
	for _, c := range []struct {
		method, path string
		body         any
	}{
		{http.MethodPatch, "/people/" + f.duplicate, map[string]any{"firstName": "Changed"}},
		{http.MethodDelete, "/people/" + f.duplicate + "/photo", nil},
		{http.MethodPut, "/people/" + f.duplicate + "/invitation", map[string]any{"email": "dup@example.com"}},
	} {
		if r := h.do(c.method, c.path, h.admin, c.body); r.status != 404 {
			t.Fatalf("%s %s on a hidden person: %d %v, want 404", c.method, c.path, r.status, r.body)
		}
	}
	if r := h.linkSpouse(f.duplicate, f.grace, "current"); r.status != 422 || r.details()["field"] != "personId" {
		t.Fatalf("link a hidden person: %d %v, want 422 invalid_field naming personId", r.status, r.body)
	}
	// Hiding again changes nothing.
	mustStatus(t, h.hide(f.duplicate), http.StatusNoContent)

	// AD-19 — Kept, not erased; E01-REQ-24: back with every field, the photo and the link.
	mustStatus(t, h.restore(f.duplicate), http.StatusNoContent)
	after := h.do(http.MethodGet, "/people/"+f.duplicate, h.admin, nil)
	mustStatus(t, after, http.StatusOK)
	for _, field := range []string{"firstName", "lastName", "sex", "birth", "livingStatus", "family"} {
		if !reflect.DeepEqual(before.body[field], after.body[field]) {
			t.Fatalf("%s after restore = %v, want %v", field, after.body[field], before.body[field])
		}
	}
	if after.body["photo"] == nil {
		t.Fatal("photo gone after restore")
	}
	wantSpouse := false
	for _, k := range h.familyAs(f.ana, f.peterToken) {
		if k.id == f.duplicate && k.relation == "spouse" && k.kind == "former" {
			wantSpouse = true
		}
	}
	if !wantSpouse {
		t.Fatal("restored duplicate is not back on Ana's Family card as former husband")
	}
	if got := h.searchIDs("Richard", f.peterToken); len(got) != 2 {
		t.Fatalf("search Richard after restore = %v, want both", got)
	}
	mustStatus(t, h.restore(f.duplicate), http.StatusNoContent)
	for _, path := range []string{"/hide", "/restore"} {
		if r := h.do(http.MethodPost, "/people/"+uuid.NewString()+path, h.admin, nil); r.status != 404 {
			t.Fatalf("%s a missing person: %d, want 404", path, r.status)
		}
	}
}

func TestSiblingsStaySiblings(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	mustStatus(t, h.hide(f.richard), http.StatusNoContent)
	family := h.familyAs(f.peter, f.peterToken)
	got := make([]string, 0, len(family))
	for _, k := range family {
		got = append(got, k.relation+":"+k.name+":"+k.kind)
	}
	want := []string{"parent:Ana:biological", "sibling:Mia:full"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("Peter's family with Richard hidden = %v, want %v", got, want)
	}
	// Half and step siblings through hidden Richard keep their kinds too.
	leo := h.person(map[string]any{"firstName": "Leo", "sex": "male", "livingStatus": "living"})
	sam := h.person(map[string]any{"firstName": "Sam", "sex": "male", "livingStatus": "living"})
	mustStatus(t, h.restore(f.richard), http.StatusNoContent)
	mustStatus(t, h.linkParent(f.richard, leo, "biological"), http.StatusCreated)
	mustStatus(t, h.linkParent(f.luz, leo, "biological"), http.StatusCreated)
	mustStatus(t, h.linkParent(f.richard, sam, "step"), http.StatusCreated)
	mustStatus(t, h.hide(f.richard), http.StatusNoContent)
	got = got[:0]
	for _, k := range h.familyAs(f.peter, f.peterToken) {
		got = append(got, k.relation+":"+k.name+":"+k.kind)
	}
	slices.Sort(got)
	want = []string{"parent:Ana:biological", "sibling:Leo:half", "sibling:Mia:full", "sibling:Sam:step"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("Peter's family with Richard hidden = %v, want %v", got, want)
	}
	// Richard's own parents lose their child too.
	if slices.Contains(familyIDs(h.familyAs(f.medy, h.admin)), f.richard) {
		t.Fatal("Lola Medy's Family card still lists hidden Richard")
	}
}

func TestHidingARelativeEndsAccess(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	peterUser := strings.Split(f.peterToken, "|")[0]

	mustStatus(t, h.hide(f.peter), http.StatusNoContent)
	// E01-REQ-23: access removed, next request refused, sessions ended.
	if r := h.accessOf(f.peter); r.status != 200 || r.body["status"] != access.AccessRemoved {
		t.Fatalf("access of hidden Peter: %d %v, want removed", r.status, r.body)
	}
	if r := h.do(http.MethodGet, "/me", f.peterToken, nil); r.status != 404 || r.code() != shared.CodeNotFound {
		t.Fatalf("hidden Peter's /me: %d %v, want 404 not_found", r.status, r.body)
	}
	ended := h.sessions.endedFor()
	if len(ended) != 1 || ended[0].userID == nil || ended[0].userID.String() != peterUser || ended[0].email != "peter@example.com" {
		t.Fatalf("sessions ended = %+v, want Peter's user", ended)
	}

	// E01-REQ-25: restored, he still can't sign in until a new invitation.
	mustStatus(t, h.restore(f.peter), http.StatusNoContent)
	if r := h.accessOf(f.peter); r.body["status"] != access.AccessRemoved {
		t.Fatalf("access after restore: %v, want removed", r.body)
	}
	if r := h.do(http.MethodGet, "/me", relativeToken("peter@example.com"), nil); r.status != 404 {
		t.Fatalf("a new sign-in for restored Peter: %d, want 404", r.status)
	}
	sender := &recordingSender{}
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	signIn := access.NewSignIn(sender, access.NewInvitations(h.viewers, h.record, h.inviter, access.NewRemovals(h.viewers, h.sessions, logger), h.events, logger), adminEmail, access.SignInLimits{}, logger)
	signIn.Request(context.Background(), "req", "peter@example.com")
	if len(sender.sent) != 0 {
		t.Fatalf("links sent to restored Peter = %v, want none", sender.sent)
	}
	if r := h.do(http.MethodPost, "/sign-in-requests", "", map[string]any{"email": "peter@example.com"}); r.status != http.StatusAccepted {
		t.Fatalf("sign-in request: %d, want the same 202", r.status)
	}
}

func TestTheAdminMayHideHerself(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	// She also invited her own record, so it holds a relative row.
	mustStatus(t, h.invite(f.marie, adminEmail), http.StatusOK)
	mustStatus(t, h.do(http.MethodGet, "/me", h.admin, nil), http.StatusOK)

	mustStatus(t, h.hide(f.marie), http.StatusNoContent)
	me := h.do(http.MethodGet, "/me", h.admin, nil)
	if me.status != 200 || me.body["role"] != "admin" {
		t.Fatalf("/me after hiding herself: %d %v, want admin", me.status, me.body)
	}
	if ended := h.sessions.endedFor(); len(ended) != 0 {
		t.Fatalf("sessions ended = %+v, want the admin's left alone", ended)
	}
	// Her hidden record counts as none, so she lands on Welcome, not on it.
	if _, linked := me.body["personId"]; linked || me.body["ownRecordHidden"] != true {
		t.Fatalf("/me after hiding herself = %v, want no personId and ownRecordHidden", me.body)
	}
	h.addPerson("Someone", "", "unknown", 0)
	mustStatus(t, h.restore(f.marie), http.StatusNoContent)
	if me := h.do(http.MethodGet, "/me", h.admin, nil); me.body["personId"] != f.marie || me.body["ownRecordHidden"] != nil {
		t.Fatalf("/me after restoring herself = %v, want her record again", me.body)
	}
}

// AD-19: a hidden person's links are kept for the restore, so a stale page
// can neither change nor remove them.
func TestHiddenLinksStayForTheRestore(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	links := map[string]string{}
	for _, k := range h.family(f.duplicate) {
		links[k.relation] = k.linkID
	}
	for _, k := range h.family(f.mia) {
		if k.relation == "parent" && k.id == f.richard {
			links["parent"] = k.linkID
		}
	}
	mustStatus(t, h.hide(f.duplicate), http.StatusNoContent)
	mustStatus(t, h.hide(f.richard), http.StatusNoContent)

	for _, c := range []struct{ method, path string }{
		{http.MethodPatch, "/spouse-links/" + links["spouse"]},
		{http.MethodDelete, "/spouse-links/" + links["spouse"]},
		{http.MethodPatch, "/parent-links/" + links["parent"]},
		{http.MethodDelete, "/parent-links/" + links["parent"]},
	} {
		body := map[string]any{"status": "current"}
		if strings.HasPrefix(c.path, "/parent-links/") {
			body = map[string]any{"kind": "adoptive"}
		}
		if c.method == http.MethodDelete {
			body = nil
		}
		if r := h.do(c.method, c.path, h.admin, body); r.status != 404 || r.code() != shared.CodeNotFound {
			t.Fatalf("%s %s on a hidden person's link: %d %v, want 404 not_found", c.method, c.path, r.status, r.body)
		}
	}
	mustStatus(t, h.restore(f.duplicate), http.StatusNoContent)
	mustStatus(t, h.restore(f.richard), http.StatusNoContent)
	if got := summary(h.family(f.duplicate)); !reflect.DeepEqual(got, []string{"spouse:Ana:former"}) {
		t.Fatalf("duplicate Richard's family after restore = %v, want his former wife Ana", got)
	}
	if !slices.Contains(summary(h.family(f.mia)), "parent:Richard:biological") {
		t.Fatalf("Mia's family after restore = %v, want her father Richard, biological", summary(h.family(f.mia)))
	}
}

func TestHiddenMatchesWarn(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	mustStatus(t, h.hide(f.duplicate), http.StatusNoContent)
	r := h.do(http.MethodPost, "/people", h.admin, map[string]any{
		"firstName": "Richard", "lastName": "Reyes", "birth": map[string]any{"year": 1969, "about": false},
	})
	if r.status != 409 || r.code() != shared.CodePossibleDuplicate {
		t.Fatalf("add a third Richard: %d %v, want 409 possible_duplicate", r.status, r.body)
	}
	matches, _ := r.details()["matches"].([]any)
	hidden := map[string]any{}
	for _, m := range matches {
		match, _ := m.(map[string]any)
		hidden[fmt.Sprint(match["id"])] = match["hidden"]
	}
	want := map[string]any{f.richard: nil, f.duplicate: true}
	if !reflect.DeepEqual(hidden, want) {
		t.Fatalf("matches by hidden flag = %v, want only the duplicate flagged", hidden)
	}
}

func TestHiddenPeopleList(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	empty := h.doList(http.MethodGet, "/hidden-people", h.admin)
	if empty.status != 200 || len(empty.items) != 0 {
		t.Fatalf("hidden list before hiding: %d %v, want empty", empty.status, empty.items)
	}
	mustStatus(t, h.hide(f.duplicate), http.StatusNoContent)
	list := h.doList(http.MethodGet, "/hidden-people", h.admin)
	if list.status != 200 || len(list.items) != 1 {
		t.Fatalf("hidden list: %d %v, want one person", list.status, list.items)
	}
	item := list.items[0]
	if item["id"] != f.duplicate || item["name"] != "Richard Reyes" || item["birthYear"] != float64(1969) || item["hiddenAt"] == nil {
		t.Fatalf("hidden row = %v, want Richard Reyes, 1969, with when", item)
	}
	mustStatus(t, h.restore(f.duplicate), http.StatusNoContent)
	if after := h.doList(http.MethodGet, "/hidden-people", h.admin); len(after.items) != 0 {
		t.Fatalf("hidden list after restore = %v, want empty", after.items)
	}
}

func TestHideAndRemoveNeedTheAdmin(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	mustStatus(t, h.hide(f.duplicate), http.StatusNoContent)
	calls := []struct{ method, path string }{
		{http.MethodPost, "/people/" + f.medy + "/hide"},
		{http.MethodPost, "/people/" + f.duplicate + "/restore"},
		{http.MethodGet, "/hidden-people"},
		{http.MethodDelete, "/people/" + f.grace + "/access"},
	}
	for _, token := range []string{f.peterToken, f.graceToken, "", relativeToken("stranger@example.com")} {
		for _, c := range calls {
			if r := h.do(c.method, c.path, token, nil); r.status != 404 || r.code() != shared.CodeNotFound {
				t.Errorf("%s %s as %q: %d %v, want 404 not_found", c.method, c.path, token, r.status, r.body)
			}
		}
	}
	if got := h.searchIDs("Lola", h.admin); !reflect.DeepEqual(got, []string{f.medy}) {
		t.Fatalf("Lola after refused hide = %v, want still shown", got)
	}
	if got := h.doList(http.MethodGet, "/hidden-people", h.admin); len(got.items) != 1 {
		t.Fatalf("hidden list after refused restore = %v, want the duplicate still hidden", got.items)
	}
	// Grace's own refused calls signed her in; her access is not removed.
	if r := h.accessOf(f.grace); r.body["status"] != access.AccessActive {
		t.Fatalf("Grace after refused removal: %v, want active", r.body)
	}
}

// The story's high-risk check: with one person hidden and one relative
// removed, every read the admin or a relative can make leaves the hidden
// person out, except the hidden list and the duplicate warning, and the
// removed relative gets nothing but not_found.
func TestHiddenNeverLeaks(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	mustStatus(t, h.do(http.MethodGet, "/me", f.graceToken, nil), http.StatusOK)
	mustStatus(t, h.hide(f.duplicate), http.StatusNoContent)
	mustStatus(t, h.do(http.MethodDelete, "/people/"+f.grace+"/access", h.admin, nil), http.StatusNoContent)

	shown := []string{f.marie, f.ando, f.medy, f.richard, f.ana, f.peter, f.mia, f.grace, f.luz}
	var paths []string
	for _, id := range shown {
		paths = append(paths, "/people/"+id)
	}
	for _, name := range []string{"Richard", "Reyes", "ri", "Rich", "re"} {
		paths = append(paths, "/people?name="+url.QueryEscape(name))
	}
	paths = append(paths, "/me")
	for _, viewer := range []struct{ name, token string }{{"admin", h.admin}, {"Peter", f.peterToken}} {
		for _, path := range paths {
			status, body := h.rawText(path, viewer.token)
			if status != http.StatusOK {
				t.Fatalf("%s %s: %d %s", viewer.name, path, status, body)
			}
			if strings.Contains(body, f.duplicate) {
				t.Fatalf("%s %s names the hidden person: %s", viewer.name, path, body)
			}
		}
	}
	adminOnly := []string{"/people/" + f.ana + "/access", "/people/" + f.peter + "/access"}
	for _, path := range adminOnly {
		if status, body := h.rawText(path, h.admin); status != http.StatusOK || strings.Contains(body, f.duplicate) {
			t.Fatalf("admin %s: %d %s", path, status, body)
		}
	}
	// The removed relative gets not_found for everything she could ask.
	for _, path := range append(paths, "/hidden-people") {
		if r := h.do(http.MethodGet, path, f.graceToken, nil); r.status != 404 || r.code() != shared.CodeNotFound {
			t.Fatalf("removed Grace %s: %d %v, want 404 not_found", path, r.status, r.body)
		}
	}
}

// rawText fetches path as text, whatever its JSON shape.
func (h *harness) rawText(path, token string) (int, string) {
	h.t.Helper()
	req, err := http.NewRequest(http.MethodGet, h.server.URL+path, nil)
	if err != nil {
		h.t.Fatal(err)
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		h.t.Fatal(err)
	}
	defer func() { _ = resp.Body.Close() }()
	var buf bytes.Buffer
	if _, err := buf.ReadFrom(resp.Body); err != nil {
		h.t.Fatal(err)
	}
	return resp.StatusCode, buf.String()
}
