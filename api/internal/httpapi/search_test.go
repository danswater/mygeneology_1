package httpapi_test

import (
	"fmt"
	"net/http"
	"net/url"
	"reflect"
	"slices"
	"testing"

	"github.com/danswater/mygeneology_1/api/internal/shared"
)

func TestSearchByName(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	tests := []struct {
		name   string
		viewer string
		token  string
		query  string
		want   string
	}{
		{name: "E01-REQ-40 a signed-in relative", viewer: "Peter", token: f.peterToken, query: "Lola", want: f.medy},
		{name: "an invited relative", viewer: "Grace", token: f.graceToken, query: "Lola", want: f.medy},
		{name: "part of the first name", viewer: "admin", token: h.admin, query: "reme", want: f.medy},
		{name: "middle name in capitals", viewer: "admin", token: h.admin, query: "CRUZ", want: f.medy},
		{name: "part of the nickname", viewer: "admin", token: h.admin, query: "medy", want: f.medy},
		{name: "accents ignored", viewer: "Peter", token: f.peterToken, query: "Pena", want: f.luz},
		{name: "accents typed", viewer: "Peter", token: f.peterToken, query: "PEÑA", want: f.luz},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := h.searchIDs(tt.query, tt.token); !slices.Contains(got, tt.want) {
				t.Fatalf("%s searches %q = %v, want %s listed", tt.viewer, tt.query, got, tt.want)
			}
		})
	}
	// Peter's row carries the name, nickname and birth year only.
	r := h.doList(http.MethodGet, "/people?name=Lola", f.peterToken)
	want := map[string]any{
		"id": f.medy, "name": "Remedios Cruz Reyes", "firstName": "Remedios", "lastName": "Reyes",
		"nickname": "Lola Medy", "birthYear": float64(1941),
	}
	if len(r.items) != 1 || !reflect.DeepEqual(r.items[0], want) {
		t.Fatalf("Peter's search row = %v, want %v", r.items, want)
	}
	// An accent-free search is no wildcard: "Pena" doesn't find "Pina".
	h.addPerson("Pina", "", "female", 1980)
	if got := h.searchIDs("Pena", h.admin); !reflect.DeepEqual(got, []string{f.luz}) {
		t.Fatalf("search Pena = %v, want only Tita Luz Peña", got)
	}
}

func TestSearchNeedsTwoLetters(t *testing.T) {
	h := newHarness(t)
	f := newS4Family(h)
	for _, query := range []string{"L", "  L ", "", "   "} {
		r := h.doList(http.MethodGet, "/people?name="+url.QueryEscape(query), f.peterToken)
		if r.status != 200 || len(r.items) != 0 {
			t.Fatalf("search %q: %d %v, want 200 and no people", query, r.status, r.items)
		}
	}
}

func TestSearchTwentyAtMost(t *testing.T) {
	h := newHarness(t)
	for i := range 25 {
		h.addPerson(fmt.Sprintf("Santos%02d", i), "", "unknown", 0)
	}
	if got := h.searchIDs("Santos", h.admin); len(got) != 20 {
		t.Fatalf("search Santos found %d, want 20", len(got))
	}
}

func TestSearchRefusesStrangers(t *testing.T) {
	h := newHarness(t)
	h.addPerson("Ana", "", "female", 1970)
	for _, token := range []string{"", "garbage", relativeToken("stranger@example.com")} {
		if r := h.do(http.MethodGet, "/people?name=Ana", token, nil); r.status != 404 || r.code() != shared.CodeNotFound {
			t.Fatalf("search as %q: %d %v, want 404 not_found", token, r.status, r.body)
		}
	}
}
