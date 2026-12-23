package httpapi_test

import (
	"encoding/json"
	"io"
	"net/http"
	"slices"
	"sort"
	"strings"
	"testing"
)

// The S3 test family (story 1.3, Verification). Lolo Ando and Lola Medy are
// Richard's parents; Richard and Ana are Peter's.
type privacyFamily struct {
	ando, medy, richard, ana, peter, rosa, ben, lito string
}

func newPrivacyFamily(h *harness) privacyFamily {
	h.t.Helper()
	date := func(y, m, d int) map[string]any {
		return map[string]any{"year": y, "month": m, "day": d, "about": false}
	}
	f := privacyFamily{
		ando: h.person(map[string]any{
			"firstName": "Ando", "sex": "male", "birth": date(1915, 5, 3), "death": date(1990, 1, 20),
			"address": map[string]any{"line": "2 Rizal St", "city": "Loay", "country": "Philippines"},
		}),
		medy: h.person(map[string]any{
			"firstName": "Remedios", "nickname": "Lola Medy", "sex": "female", "livingStatus": "living", "birth": date(1941, 6, 14),
			"address": map[string]any{"line": "7 Gallares St", "city": "Tagbilaran", "country": "Philippines"},
		}),
		richard: h.person(map[string]any{
			"firstName": "Richard", "sex": "male", "livingStatus": "living", "birth": date(1969, 2, 2),
			"address": map[string]any{"line": "9 Gallares St", "city": "Tagbilaran", "country": "Philippines"},
		}),
		ana: h.person(map[string]any{"firstName": "Ana", "sex": "female", "livingStatus": "living", "birth": map[string]any{"year": 1972, "about": false}}),
		peter: h.person(map[string]any{
			"firstName": "Peter", "sex": "male", "livingStatus": "living", "birth": date(1998, 3, 12),
			"address": map[string]any{"line": "14 Mabini St", "city": "Tagbilaran", "country": "Philippines"},
		}),
		rosa: h.person(map[string]any{"firstName": "Rosa", "livingStatus": "unknown", "birth": date(1910, 8, 1)}),
		ben:  h.person(map[string]any{"firstName": "Ben", "livingStatus": "unknown", "birth": date(1950, 4, 9)}),
		lito: h.person(map[string]any{"firstName": "Lito", "livingStatus": "unknown"}),
	}
	mustStatus(h.t, h.linkParent(f.ando, f.richard, "biological"), 201)
	mustStatus(h.t, h.linkParent(f.medy, f.richard, "biological"), 201)
	mustStatus(h.t, h.linkParent(f.richard, f.peter, "biological"), 201)
	mustStatus(h.t, h.linkParent(f.ana, f.peter, "biological"), 201)
	return f
}

// raw fetches a person as JSON text and as a map, so a test can check both
// which keys came back and that no withheld value appears anywhere.
func (h *harness) raw(path, token string) (int, string, map[string]any) {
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
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		h.t.Fatal(err)
	}
	body := map[string]any{}
	if err := json.Unmarshal(data, &body); err != nil {
		h.t.Fatalf("decode %s: %v", data, err)
	}
	return resp.StatusCode, string(data), body
}

func keys(v any) []string {
	m, _ := v.(map[string]any)
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

// TestPrivacyForEveryViewer reads the raw API reply for every viewer type and
// every test person, and fails if a withheld field or value appears
// (story 1.3, high-risk check; spine, Before release).
func TestPrivacyForEveryViewer(t *testing.T) {
	h := newHarness(t)
	f := newPrivacyFamily(h)
	if r := h.invite(f.peter, "peter@example.test"); r.status != 200 {
		t.Fatalf("invite Peter: %d %v", r.status, r.body)
	}
	peter := relativeToken("peter@example.test")
	stranger := relativeToken("stranger@example.test")

	full := []string{"about", "day", "month", "year"}
	yearOnly := []string{"about", "year"}
	street := []string{"city", "country", "line"}
	cityOnly := []string{"city", "country"}

	tests := []struct {
		name        string
		token       string
		id          string
		wantBirth   []string
		wantDeath   []string
		wantAddress []string
		wantStatus  bool // livingStatus present
		wantSelf    bool // isViewer present and true
		mustNotHave []string
	}{
		{name: "admin on Lola", token: h.admin, id: f.medy, wantBirth: full, wantAddress: street, wantStatus: true},
		{name: "admin on Lolo Ando", token: h.admin, id: f.ando, wantBirth: full, wantDeath: full, wantAddress: street, wantStatus: true},
		{name: "admin on Richard", token: h.admin, id: f.richard, wantBirth: full, wantAddress: street, wantStatus: true},
		{name: "admin on Ana, year only stored", token: h.admin, id: f.ana, wantBirth: yearOnly, wantStatus: true},
		{name: "admin on Peter", token: h.admin, id: f.peter, wantBirth: full, wantAddress: street, wantStatus: true},
		{name: "admin on Rosa", token: h.admin, id: f.rosa, wantBirth: full, wantStatus: true},
		{name: "admin on Ben", token: h.admin, id: f.ben, wantBirth: full, wantStatus: true},
		{name: "admin on Lito", token: h.admin, id: f.lito, wantStatus: true},
		{name: "E01-REQ-28 Peter on himself", token: peter, id: f.peter, wantBirth: full, wantAddress: street, wantSelf: true},
		{name: "INV-1, INV-7 Peter on Lola", token: peter, id: f.medy, wantBirth: yearOnly, wantAddress: cityOnly, mustNotHave: []string{"Gallares", `"month"`, `"day"`, "null"}},
		{name: "INV-1, INV-7 Peter on Richard", token: peter, id: f.richard, wantBirth: yearOnly, wantAddress: cityOnly, mustNotHave: []string{"Gallares", "null"}},
		{name: "E01-REQ-31 Peter on Ana, year only and no address", token: peter, id: f.ana, wantBirth: yearOnly},
		{name: "E01-REQ-29, INV-7 Peter on Lolo Ando", token: peter, id: f.ando, wantBirth: full, wantDeath: full, wantAddress: cityOnly, mustNotHave: []string{"Rizal"}},
		{name: "E01-REQ-27 Peter on Rosa, unknown and born 1910", token: peter, id: f.rosa, wantBirth: full},
		{name: "E01-REQ-26 Peter on Ben, unknown and born 1950", token: peter, id: f.ben, wantBirth: yearOnly},
		{name: "E01-REQ-26 Peter on Lito, unknown and no birth year", token: peter, id: f.lito},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			status, text, body := h.raw("/people/"+tt.id, tt.token)
			if status != 200 {
				t.Fatalf("status %d: %s", status, text)
			}
			for field, want := range map[string][]string{"birth": tt.wantBirth, "death": tt.wantDeath, "address": tt.wantAddress} {
				if _, has := body[field]; has != (len(want) > 0) {
					t.Errorf("%s present = %v, want %v", field, has, len(want) > 0)
				}
				if got := keys(body[field]); len(want) > 0 && !slices.Equal(got, want) {
					t.Errorf("%s keys = %v, want %v", field, got, want)
				}
			}
			if _, has := body["livingStatus"]; has != tt.wantStatus {
				t.Errorf("livingStatus present = %v, want %v", has, tt.wantStatus)
			}
			if self, _ := body["isViewer"].(bool); self != tt.wantSelf {
				t.Errorf("isViewer = %v, want %v", body["isViewer"], tt.wantSelf)
			}
			if _, has := body["isViewer"]; has && !tt.wantSelf {
				t.Error("isViewer is present on someone else's record")
			}
			for _, s := range tt.mustNotHave {
				if strings.Contains(text, s) {
					t.Errorf("reply contains %q: %s", s, text)
				}
			}
		})
	}

	// The Family card's kin carry no dates or streets: Richard's reply names
	// his parents and his son, but holds only Richard's own year.
	_, text, body := h.raw("/people/"+f.richard, peter)
	for _, s := range []string{"Gallares", "Mabini", "Rizal", "1941", "1915", "1998"} {
		if strings.Contains(text, s) {
			t.Errorf("Richard's reply to Peter contains %q: %s", s, text)
		}
	}
	if family, _ := body["family"].([]any); len(family) != 3 {
		t.Errorf("Richard's family = %v, want his two parents and Peter", body["family"])
	}

	// INV-2: a signed-in stranger and a visitor with no token get nothing.
	for name, token := range map[string]string{"stranger": stranger, "no token": ""} {
		for _, id := range []string{f.ando, f.medy, f.richard, f.ana, f.peter, f.rosa, f.ben, f.lito} {
			status, _, body := h.raw("/people/"+id, token)
			if status != 404 || !slices.Equal(keys(body), []string{"error"}) {
				t.Errorf("%s on %s: %d %v, want 404 with only an error", name, id, status, body)
			}
		}
	}
}
