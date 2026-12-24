package httpapi_test

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"testing"

	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// addPerson adds an invented person and returns their id. year 0 means no birth date.
func (h *harness) addPerson(first, nickname, sex string, year int) string {
	h.t.Helper()
	body := map[string]any{"firstName": first, "sex": sex}
	if nickname != "" {
		body["nickname"] = nickname
	}
	if year != 0 {
		body["birth"] = map[string]any{"year": year, "about": false}
	}
	r := h.do(http.MethodPost, "/people", h.admin, body)
	if r.status != 201 {
		h.t.Fatalf("add %s: %d %v", first, r.status, r.body)
	}
	id, _ := r.body["id"].(string)
	return id
}

type listReply struct {
	status int
	items  []map[string]any
}

func (h *harness) doList(method, path, token string) listReply {
	h.t.Helper()
	req, err := http.NewRequest(method, h.server.URL+path, nil)
	if err != nil {
		h.t.Fatal(err)
	}
	req.Header.Set("Authorization", "Bearer "+token)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		h.t.Fatal(err)
	}
	defer func() { _ = resp.Body.Close() }()
	out := listReply{status: resp.StatusCode}
	if err := json.NewDecoder(resp.Body).Decode(&out.items); err != nil {
		h.t.Fatalf("decode list: %v", err)
	}
	return out
}

func (h *harness) linkParent(parent, child, kind string) reply {
	h.t.Helper()
	return h.do(http.MethodPost, "/parent-links", h.admin, map[string]any{"parentId": parent, "childId": child, "kind": kind})
}

func (h *harness) linkSpouse(person, spouse, status string) reply {
	h.t.Helper()
	return h.do(http.MethodPost, "/spouse-links", h.admin, map[string]any{"personId": person, "spouseId": spouse, "status": status})
}

type kin struct {
	id, first, name, sex, relation, kind, linkID string
}

func (h *harness) family(id string) []kin {
	h.t.Helper()
	r := h.do(http.MethodGet, "/people/"+id, h.admin, nil)
	if r.status != 200 {
		h.t.Fatalf("get %s: %d %v", id, r.status, r.body)
	}
	items, _ := r.body["family"].([]any)
	out := make([]kin, 0, len(items))
	for _, item := range items {
		m, _ := item.(map[string]any)
		k := kin{}
		k.id, _ = m["id"].(string)
		k.first, _ = m["firstName"].(string)
		k.name, _ = m["displayName"].(string)
		k.sex, _ = m["sex"].(string)
		k.relation, _ = m["relation"].(string)
		k.kind, _ = m["kind"].(string)
		k.linkID, _ = m["linkId"].(string)
		out = append(out, k)
	}
	return out
}

func summary(family []kin) []string {
	out := make([]string, 0, len(family))
	for _, k := range family {
		out = append(out, k.relation+":"+k.name+":"+k.kind)
	}
	return out
}

func wantFamily(t *testing.T, got []kin, want ...string) {
	t.Helper()
	s := summary(got)
	if fmt.Sprint(s) != fmt.Sprint(want) {
		t.Fatalf("family = %v, want %v", s, want)
	}
}

func mustStatus(t *testing.T, r reply, status int) {
	t.Helper()
	if r.status != status {
		t.Fatalf("reply = %d %v, want %d", r.status, r.body, status)
	}
}

// The S2 test family: Richard with his father Tomas and step-mother Carmen,
// his former wife Ana and current wife Grace, Peter (with Ana) and Mia (with
// Grace); Leo is Ana's alone; Zoe is Grace's, step-linked to Richard.
type testFamily struct {
	tomas, carmen, richard, ana, grace, peter, mia, leo, zoe, nobody string
}

func newTestFamily(h *harness) testFamily {
	f := testFamily{
		tomas:   h.addPerson("Tomas", "", "male", 1940),
		carmen:  h.addPerson("Carmen", "", "female", 1945),
		richard: h.addPerson("Richard", "Chard", "male", 1969),
		ana:     h.addPerson("Ana", "", "female", 1970),
		grace:   h.addPerson("Grace", "", "female", 1975),
		peter:   h.addPerson("Peter", "", "male", 1998),
		mia:     h.addPerson("Mia", "", "female", 2003),
		leo:     h.addPerson("Leo", "", "unknown", 2001),
		zoe:     h.addPerson("Zoe", "", "female", 1996),
		nobody:  h.addPerson("Nina", "", "female", 0),
	}
	for _, l := range []struct{ parent, child, kind string }{
		{f.tomas, f.richard, "biological"},
		{f.carmen, f.richard, "step"},
		{f.richard, f.peter, "biological"},
		{f.ana, f.peter, "biological"},
		{f.richard, f.mia, "biological"},
		{f.grace, f.mia, "biological"},
		{f.ana, f.leo, "biological"},
		{f.grace, f.zoe, "biological"},
		{f.richard, f.zoe, "step"},
		{f.richard, f.nobody, "adoptive"},
	} {
		mustStatus(h.t, h.linkParent(l.parent, l.child, l.kind), 201)
	}
	mustStatus(h.t, h.linkSpouse(f.richard, f.ana, "former"), 201)
	mustStatus(h.t, h.linkSpouse(f.grace, f.richard, "current"), 201)
	return f
}

func TestParentLinks(t *testing.T) {
	h := newHarness(t)
	ramon := h.addPerson("Ramon", "", "male", 1950)
	liza := h.addPerson("Liza", "", "female", 1980)
	r := h.linkParent(ramon, liza, "adoptive")
	mustStatus(t, r, 201)
	if _, err := uuid.Parse(fmt.Sprint(r.body["id"])); err != nil {
		t.Fatalf("link id = %v", r.body["id"])
	}
	wantFamily(t, h.family(liza), "parent:Ramon:adoptive")
	wantFamily(t, h.family(ramon), "child:Liza:adoptive")
	if got := h.family(liza)[0]; got.linkID != r.body["id"] || got.sex != "male" {
		t.Fatalf("kin = %+v, want link id %v and sex male", got, r.body["id"])
	}

	// Repeating the pair, with any kind, returns the existing link.
	again := h.linkParent(ramon, liza, "step")
	if again.status != 200 || again.body["id"] != r.body["id"] {
		t.Fatalf("repeat: %d %v, want 200 with %v", again.status, again.body, r.body["id"])
	}
	if h.count("parent_link") != 1 {
		t.Fatal("a repeated link added a row")
	}
	wantFamily(t, h.family(liza), "parent:Ramon:adoptive")
}

func TestSpouseLinks(t *testing.T) {
	h := newHarness(t)
	richard := h.addPerson("Richard", "", "male", 1969)
	ana := h.addPerson("Ana", "", "female", 1970)
	r := h.linkSpouse(richard, ana, "former")
	mustStatus(t, r, 201)
	// The same pair in the other order is the same link.
	again := h.linkSpouse(ana, richard, "current")
	if again.status != 200 || again.body["id"] != r.body["id"] {
		t.Fatalf("repeat: %d %v, want 200 with %v", again.status, again.body, r.body["id"])
	}
	if h.count("spouse_link") != 1 {
		t.Fatal("a repeated link added a row")
	}
	wantFamily(t, h.family(richard), "spouse:Ana:former")
	wantFamily(t, h.family(ana), "spouse:Richard:former") // No nickname: the first name.

	self := h.linkSpouse(richard, richard, "current")
	if self.status != 422 || self.code() != shared.CodeInvalidField || self.details()["field"] != "spouseId" {
		t.Fatalf("self spouse: %d %v, want 422 invalid_field spouseId", self.status, self.body)
	}
	if h.count("spouse_link") != 1 {
		t.Fatal("a refused link saved a row")
	}
}

func TestMissingPeopleAreInvalidFields(t *testing.T) {
	h := newHarness(t)
	richard := h.addPerson("Richard", "", "male", 1969)
	tests := []struct {
		name, path string
		body       map[string]any
		field      string
	}{
		{name: "missing parent", path: "/parent-links", body: map[string]any{"parentId": uuid.NewString(), "childId": richard, "kind": "biological"}, field: "parentId"},
		{name: "missing child", path: "/parent-links", body: map[string]any{"parentId": richard, "childId": uuid.NewString(), "kind": "biological"}, field: "childId"},
		{name: "missing spouse", path: "/spouse-links", body: map[string]any{"personId": richard, "spouseId": uuid.NewString(), "status": "current"}, field: "spouseId"},
		{name: "unknown kind", path: "/parent-links", body: map[string]any{"parentId": richard, "childId": uuid.NewString(), "kind": "foster"}, field: "kind"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := h.do(http.MethodPost, tt.path, h.admin, tt.body)
			if r.status != 422 || r.code() != shared.CodeInvalidField || r.details()["field"] != tt.field {
				t.Fatalf("reply = %d %v, want 422 invalid_field %s", r.status, r.body, tt.field)
			}
		})
	}
	if h.count("parent_link")+h.count("spouse_link") != 0 {
		t.Fatal("a refused link saved a row")
	}
}

func TestChangeAndRemoveLinks(t *testing.T) {
	h := newHarness(t)
	f := newTestFamily(h)
	var anaLink, carmenLink string
	for _, k := range h.family(f.richard) {
		switch k.id {
		case f.ana:
			anaLink = k.linkID
		case f.carmen:
			carmenLink = k.linkID
		}
	}

	mustStatus(t, h.do(http.MethodPatch, "/spouse-links/"+anaLink, h.admin, map[string]any{"status": "current"}), 200)
	mustStatus(t, h.do(http.MethodPatch, "/parent-links/"+carmenLink, h.admin, map[string]any{"kind": "adoptive"}), 200)
	wantFamily(t, h.family(f.richard)[:4], "parent:Tomas:biological", "parent:Carmen:adoptive", "spouse:Ana:current", "spouse:Grace:current")

	mustStatus(t, h.do(http.MethodDelete, "/spouse-links/"+anaLink, h.admin, nil), 204)
	mustStatus(t, h.do(http.MethodDelete, "/parent-links/"+carmenLink, h.admin, nil), 204)
	wantFamily(t, h.family(f.richard)[:2], "parent:Tomas:biological", "spouse:Grace:current")

	missing := uuid.NewString()
	for _, call := range []struct {
		method, path string
		body         any
	}{
		{http.MethodPatch, "/spouse-links/" + missing, map[string]any{"status": "former"}},
		{http.MethodPatch, "/parent-links/" + missing, map[string]any{"kind": "step"}},
		{http.MethodDelete, "/spouse-links/" + missing, nil},
		{http.MethodDelete, "/parent-links/" + missing, nil},
		{http.MethodDelete, "/parent-links/" + carmenLink, nil},
	} {
		if r := h.do(call.method, call.path, h.admin, call.body); r.status != 404 || r.code() != shared.CodeNotFound {
			t.Fatalf("%s %s: %d %v, want 404 not_found", call.method, call.path, r.status, r.body)
		}
	}
}

func TestOwnAncestor(t *testing.T) {
	h := newHarness(t)
	f := newTestFamily(h)
	before := h.count("parent_link")
	for _, tt := range []struct{ name, parent, child string }{
		{name: "grandson as grandfather's parent", parent: f.peter, child: f.tomas},
		{name: "own parent", parent: f.richard, child: f.richard},
		{name: "son as father's parent", parent: f.mia, child: f.richard},
	} {
		t.Run(tt.name, func(t *testing.T) {
			r := h.do(http.MethodPost, "/parent-links", h.admin, map[string]any{"parentId": tt.parent, "childId": tt.child, "kind": "biological", "acknowledgeWarnings": true})
			if r.status != 422 || r.code() != shared.CodeOwnAncestor {
				t.Fatalf("reply = %d %v, want 422 own_ancestor", r.status, r.body)
			}
		})
	}
	if h.count("parent_link") != before {
		t.Fatal("a refused link saved a row")
	}
}

func TestYoungParentWarning(t *testing.T) {
	h := newHarness(t)
	parent := h.addPerson("Paolo", "", "male", 1990)
	child := h.addPerson("Pia", "", "female", 2000)
	r := h.linkParent(parent, child, "biological")
	if r.status != 409 || r.code() != shared.CodeYoungParent {
		t.Fatalf("reply = %d %v, want 409 young_parent", r.status, r.body)
	}
	if r.details()["parentId"] != parent || r.details()["age"] != float64(10) {
		t.Fatalf("details = %v, want the parent and age 10", r.details())
	}
	if h.count("parent_link") != 0 {
		t.Fatal("the warning saved a row")
	}
	kept := h.do(http.MethodPost, "/parent-links", h.admin, map[string]any{"parentId": parent, "childId": child, "kind": "biological", "acknowledgeWarnings": true})
	mustStatus(t, kept, 201)

	// Without a birth year on either side there is no warning.
	unknown := h.addPerson("Uno", "", "unknown", 0)
	mustStatus(t, h.linkParent(unknown, child, "step"), 201)
	mustStatus(t, h.linkParent(child, unknown, "step"), 422) // Pia is already Uno's child: a loop.
	late := h.addPerson("Lara", "", "female", 0)
	mustStatus(t, h.linkParent(child, late, "biological"), 201)
}

func TestFamilyCard(t *testing.T) {
	h := newHarness(t)
	f := newTestFamily(h)

	wantFamily(t, h.family(f.richard),
		"parent:Tomas:biological", "parent:Carmen:step",
		"spouse:Ana:former", "spouse:Grace:current",
		"child:Zoe:step", "child:Peter:biological", "child:Mia:biological", "child:Nina:adoptive")
	wantFamily(t, h.family(f.peter),
		"parent:Chard:biological", "parent:Ana:biological",
		"sibling:Zoe:step", "sibling:Leo:half", "sibling:Mia:half", "sibling:Nina:half")
	wantFamily(t, h.family(f.mia),
		"parent:Chard:biological", "parent:Grace:biological",
		"sibling:Zoe:half", "sibling:Peter:half", "sibling:Nina:half")

	lolo := h.addPerson("Ando", "Lolo Ando", "male", 1915)
	lola := h.addPerson("Pacing", "Lola Pacing", "female", 1918)
	medy := h.addPerson("Remedios", "Lola Medy", "female", 1941)
	ben := h.addPerson("Ben", "", "male", 1943)
	for _, child := range []string{medy, ben} {
		mustStatus(t, h.linkParent(lolo, child, "biological"), 201)
		mustStatus(t, h.linkParent(lola, child, "biological"), 201)
	}
	wantFamily(t, h.family(medy), "parent:Lolo Ando:biological", "parent:Lola Pacing:biological", "sibling:Ben:full")
	wantFamily(t, h.family(lolo), "child:Lola Medy:biological", "child:Ben:biological")
	if got := h.family(lolo)[0].first; got != "Remedios" {
		t.Fatalf("Lola Medy's firstName = %q, want Remedios for her initials", got)
	}

	// AD-4: relationships live only in the parent and spouse link tables.
	var tables []string
	rows, err := h.pool.Query(t.Context(), `select table_name from information_schema.tables
		where table_schema = 'public' and (table_name like '%link%' or table_name like '%sibling%' or table_name like '%relationship%')
		order by table_name`)
	if err != nil {
		t.Fatal(err)
	}
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err != nil {
			t.Fatal(err)
		}
		tables = append(tables, name)
	}
	if fmt.Sprint(tables) != "[parent_link spouse_link]" {
		t.Fatalf("relationship tables = %v, want only parent_link and spouse_link", tables)
	}
}

func TestFamilyPhotosAreSigned(t *testing.T) {
	h := newHarness(t)
	tomas := h.addPerson("Tomas", "", "male", 1940)
	richard := h.addPerson("Richard", "", "male", 1969)
	mustStatus(t, h.linkParent(tomas, richard, "biological"), 201)
	_, err := h.pool.Exec(t.Context(), `update person set photo_id = gen_random_uuid() where id = $1`, tomas)
	if err != nil {
		t.Fatal(err)
	}
	r := h.do(http.MethodGet, "/people/"+richard, h.admin, nil)
	family, _ := r.body["family"].([]any)
	first, _ := family[0].(map[string]any)
	photo, _ := first["photo"].(map[string]any)
	if photo["thumb"] == nil {
		t.Fatalf("kin = %v, want a signed thumb", first)
	}
}

func TestPeopleByName(t *testing.T) {
	h := newHarness(t)
	h.addPerson("Grace", "", "female", 1975)
	h.addPerson("Gregorio", "Lolo Goyo", "male", 1930)
	h.addPerson("Ana", "", "female", 1970)
	tests := []struct {
		query string
		want  []string
	}{
		{query: "Gr", want: []string{"Grace", "Gregorio"}},
		{query: "gra", want: []string{"Grace"}},
		{query: "goyo", want: []string{"Gregorio"}},
		{query: " %", want: nil},
		{query: "zz", want: nil},
	}
	for _, tt := range tests {
		t.Run(tt.query, func(t *testing.T) {
			r := h.doList(http.MethodGet, "/people?name="+url.QueryEscape(tt.query), h.admin)
			if r.status != 200 {
				t.Fatalf("reply = %d", r.status)
			}
			var names []string
			for _, item := range r.items {
				names = append(names, fmt.Sprint(item["name"]))
				if item["firstName"] != item["name"] {
					t.Fatalf("firstName = %v, want %v", item["firstName"], item["name"])
				}
			}
			if fmt.Sprint(names) != fmt.Sprint(tt.want) {
				t.Fatalf("names = %v, want %v", names, tt.want)
			}
		})
	}
	// S4: fewer than two letters is an empty list, not a refused request.
	if r := h.doList(http.MethodGet, "/people?name=G", h.admin); r.status != 200 || len(r.items) != 0 {
		t.Fatalf("one letter: %d %v, want 200 and no people", r.status, r.items)
	}
}

func TestLinksNeedTheAdmin(t *testing.T) {
	h := newHarness(t)
	f := newTestFamily(h)
	var link string
	for _, k := range h.family(f.richard) {
		if k.id == f.ana {
			link = k.linkID
		}
	}
	calls := []struct {
		method, path string
		body         any
	}{
		{http.MethodPost, "/parent-links", map[string]any{"parentId": f.ana, "childId": f.nobody, "kind": "step"}},
		{http.MethodPatch, "/parent-links/" + link, map[string]any{"kind": "step"}},
		{http.MethodDelete, "/parent-links/" + link, nil},
		{http.MethodPost, "/spouse-links", map[string]any{"personId": f.ana, "spouseId": f.tomas, "status": "current"}},
		{http.MethodPatch, "/spouse-links/" + link, map[string]any{"status": "current"}},
		{http.MethodDelete, "/spouse-links/" + link, nil},
		{http.MethodGet, "/people?name=Ana", nil},
	}
	before := h.count("parent_link") + h.count("spouse_link")
	for _, token := range []string{"", "garbage", uuid.NewString() + "|stranger@example.test"} {
		for _, c := range calls {
			r := h.do(c.method, c.path, token, c.body)
			if r.status != 404 || r.code() != shared.CodeNotFound {
				t.Fatalf("%s %s with %q: %d %v, want 404 not_found", c.method, c.path, token, r.status, r.body)
			}
		}
	}
	if h.count("parent_link")+h.count("spouse_link") != before {
		t.Fatal("a refused call changed the links")
	}
}
