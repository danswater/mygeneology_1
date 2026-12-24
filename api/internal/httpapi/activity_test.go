package httpapi_test

import (
	"context"
	"net/http"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// s5Family is story 1.5's test family: the admin with her own record, Peter
// and Mia signed in, Grace invited, Lito signed in, opened a profile and was
// removed, and 12 shown people, the admin's among them, plus one hidden.
type s5Family struct {
	marie, lola, peter, grace, mia, lito, hidden string
	peterToken, miaToken, litoToken              string
}

func newS5Family(h *harness) s5Family {
	h.t.Helper()
	living := func(first string) string {
		return h.person(map[string]any{"firstName": first, "livingStatus": "living"})
	}
	f := s5Family{
		marie: living("Marie"), lola: living("Remedios"), peter: living("Peter"),
		grace: living("Grace"), mia: living("Mia"), lito: living("Lito"),
	}
	for _, first := range []string{"Fernando", "Richard", "Ana", "Luz", "Tomas", "Pacita"} {
		living(first)
	}
	f.hidden = living("Ramon")
	if r := h.hide(f.hidden); r.status != http.StatusNoContent {
		h.t.Fatalf("hide: %d %v", r.status, r.body)
	}
	if r := h.do(http.MethodPut, "/me/person", h.admin, map[string]any{"personId": f.marie}); r.status != http.StatusNoContent {
		h.t.Fatalf("link the admin's record: %d %v", r.status, r.body)
	}
	for id, email := range map[string]string{f.peter: "peter@example.test", f.grace: "grace@example.test", f.mia: "mia@example.test", f.lito: "lito@example.test"} {
		if r := h.invite(id, email); r.status != http.StatusOK {
			h.t.Fatalf("invite %s: %d %v", email, r.status, r.body)
		}
	}
	f.peterToken, f.miaToken, f.litoToken = h.signInAs("peter@example.test"), h.signInAs("mia@example.test"), h.signInAs("lito@example.test")
	h.open(f.lola, f.litoToken)
	if r := h.do(http.MethodDelete, "/people/"+f.lito+"/access", h.admin, nil); r.status != http.StatusNoContent {
		h.t.Fatalf("remove Lito: %d %v", r.status, r.body)
	}
	return f
}

// signIn is a relative's first sign-in, which makes their invitation active.
func (h *harness) signInAs(email string) string {
	h.t.Helper()
	token := relativeToken(email)
	if r := h.do(http.MethodGet, "/me", token, nil); r.status != http.StatusOK {
		h.t.Fatalf("sign in %s: %d %v", email, r.status, r.body)
	}
	return token
}

func (h *harness) open(personID, token string) {
	h.t.Helper()
	if r := h.do(http.MethodGet, "/people/"+personID, token, nil); r.status != http.StatusOK {
		h.t.Fatalf("open %s: %d %v", personID, r.status, r.body)
	}
}

func (h *harness) appeared(token, personID string, durationMs int, device string) reply {
	h.t.Helper()
	return h.do(http.MethodPost, "/events/appeared", token, map[string]any{"surface": "profile", "personId": personID, "durationMs": durationMs, "device": device})
}

func (h *harness) activity() reply {
	h.t.Helper()
	r := h.do(http.MethodGet, "/activity", h.admin, nil)
	if r.status != http.StatusOK {
		h.t.Fatalf("activity: %d %v", r.status, r.body)
	}
	return r
}

func (h *harness) relativeID(personID string) string {
	h.t.Helper()
	var id string
	if err := h.pool.QueryRow(context.Background(), "select id::text from relative where person_id = $1", personID).Scan(&id); err != nil {
		h.t.Fatal(err)
	}
	return id
}

type event struct {
	name, actorID, personID string
	durationMs              *int
	device                  *string
	occurredAt              time.Time
}

func (h *harness) eventRows() []event {
	h.t.Helper()
	rows, err := h.pool.Query(context.Background(),
		"select name, coalesce(actor_id::text, ''), coalesce(person_id::text, ''), duration_ms, device, occurred_at from activity_event order by occurred_at, id")
	if err != nil {
		h.t.Fatal(err)
	}
	defer rows.Close()
	var out []event
	for rows.Next() {
		var e event
		if err := rows.Scan(&e.name, &e.actorID, &e.personID, &e.durationMs, &e.device, &e.occurredAt); err != nil {
			h.t.Fatal(err)
		}
		out = append(out, e)
	}
	if err := rows.Err(); err != nil {
		h.t.Fatal(err)
	}
	return out
}

func TestProfileOpenedEvents(t *testing.T) {
	h := newHarness(t)
	lola := h.person(map[string]any{"firstName": "Remedios", "livingStatus": "living"})
	peter := h.person(map[string]any{"firstName": "Peter", "livingStatus": "living"})
	h.invite(peter, "peter@example.test")
	token := h.signInAs("peter@example.test")

	before := time.Now().Add(-time.Second)
	h.open(lola, token)
	h.open(peter, token)
	got := h.eventRows()
	if len(got) != 2 {
		t.Fatalf("events = %+v, want two profile_opened", got)
	}
	relID := h.relativeID(peter)
	for i, personID := range []string{lola, peter} {
		e := got[i]
		if e.name != "profile_opened" || e.actorID != relID || e.personID != personID || e.durationMs != nil || e.device != nil {
			t.Fatalf("event %d = %+v, want profile_opened by Peter's relative id %s for %s", i, e, relID, personID)
		}
		if e.occurredAt.Before(before) || e.occurredAt.After(time.Now().Add(time.Second)) {
			t.Fatalf("event %d at %s, want now", i, e.occurredAt)
		}
	}
}

func TestNoOpenEventOnRefusalOrForTheAdmin(t *testing.T) {
	h := newHarness(t)
	lola := h.person(map[string]any{"firstName": "Remedios", "livingStatus": "living"})
	hidden := h.person(map[string]any{"firstName": "Ramon", "livingStatus": "living"})
	peter := h.person(map[string]any{"firstName": "Peter", "livingStatus": "living"})
	h.invite(peter, "peter@example.test")
	token := h.signInAs("peter@example.test")
	h.hide(hidden)

	if r := h.do(http.MethodGet, "/people/"+hidden, token, nil); r.status != http.StatusNotFound || r.code() != shared.CodeNotFound {
		t.Fatalf("hidden person: %d %v, want 404 not_found", r.status, r.body)
	}
	if r := h.do(http.MethodGet, "/people/"+lola, "", nil); r.status != http.StatusNotFound {
		t.Fatalf("no token: %d, want 404", r.status)
	}
	h.open(lola, h.admin)
	if n := h.count("activity_event"); n != 0 {
		t.Fatalf("%d events, want none for a refusal or the admin", n)
	}
}

func TestAppearedEvent(t *testing.T) {
	h := newHarness(t)
	lola := h.person(map[string]any{"firstName": "Remedios", "livingStatus": "living"})
	peter := h.person(map[string]any{"firstName": "Peter", "livingStatus": "living"})
	h.invite(peter, "peter@example.test")
	token := h.signInAs("peter@example.test")

	if r := h.appeared(token, lola, 1234, "phone"); r.status != http.StatusAccepted || len(r.body) != 0 {
		t.Fatalf("report: %d %v, want an empty 202", r.status, r.body)
	}
	if r := h.appeared(h.admin, lola, 800, "other"); r.status != http.StatusAccepted {
		t.Fatalf("the admin's report: %d %v, want 202", r.status, r.body)
	}
	got := h.eventRows()
	if len(got) != 2 {
		t.Fatalf("events = %+v, want two", got)
	}
	e := got[0]
	if e.name != "profile_appeared" || e.actorID != h.relativeID(peter) || e.personID != lola || e.durationMs == nil || *e.durationMs != 1234 || e.device == nil || *e.device != "phone" {
		t.Fatalf("event = %+v, want profile_appeared by Peter for Lola, 1234 ms on a phone", e)
	}
	var adminID string
	if err := h.pool.QueryRow(context.Background(), "select id::text from app_admin").Scan(&adminID); err != nil {
		t.Fatal(err)
	}
	if a := got[1]; a.actorID != adminID || *a.device != "other" {
		t.Fatalf("the admin's event = %+v, want her app_admin id %s and other", a, adminID)
	}
}

func TestBadAppearedReport(t *testing.T) {
	h := newHarness(t)
	lola := h.person(map[string]any{"firstName": "Remedios", "livingStatus": "living"})
	peter := h.person(map[string]any{"firstName": "Peter", "livingStatus": "living"})
	h.invite(peter, "peter@example.test")
	token := h.signInAs("peter@example.test")

	tests := []struct {
		name      string
		token     string
		body      map[string]any
		wantCode  string
		wantField string
		status    int
	}{
		{name: "negative duration", token: token, body: map[string]any{"surface": "profile", "personId": lola, "durationMs": -5, "device": "phone"}, status: 422, wantCode: shared.CodeInvalidField, wantField: "durationMs"},
		{name: "unknown device", token: token, body: map[string]any{"surface": "profile", "personId": lola, "durationMs": 900, "device": "tablet"}, status: 422, wantCode: shared.CodeInvalidField, wantField: "device"},
		{name: "no personId", token: token, body: map[string]any{"surface": "profile", "durationMs": 900, "device": "phone"}, status: 422, wantCode: shared.CodeInvalidField, wantField: "personId"},
		{name: "a duration in seconds as text", token: token, body: map[string]any{"surface": "profile", "personId": lola, "durationMs": "1.5", "device": "phone"}, status: 422, wantCode: shared.CodeInvalidField, wantField: "durationMs"},
		{name: "a fractional duration", token: token, body: map[string]any{"surface": "profile", "personId": lola, "durationMs": 900.5, "device": "phone"}, status: 422, wantCode: shared.CodeInvalidField, wantField: "durationMs"},
		{name: "device in capitals", token: token, body: map[string]any{"surface": "profile", "personId": lola, "durationMs": 900, "device": "Phone"}, status: 422, wantCode: shared.CodeInvalidField, wantField: "device"},
		{name: "unknown surface", token: token, body: map[string]any{"surface": "tree", "personId": lola, "durationMs": 900, "device": "phone"}, status: 422, wantCode: shared.CodeInvalidField, wantField: "surface"},
		{name: "no token", token: "", body: map[string]any{"surface": "profile", "personId": lola, "durationMs": 900, "device": "phone"}, status: 404, wantCode: shared.CodeNotFound},
		{name: "a stranger", token: relativeToken("stranger@example.test"), body: map[string]any{"surface": "profile", "personId": lola, "durationMs": 900, "device": "phone"}, status: 404, wantCode: shared.CodeNotFound},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := h.do(http.MethodPost, "/events/appeared", tt.token, tt.body)
			if r.status != tt.status || r.code() != tt.wantCode {
				t.Fatalf("reply = %d %v, want %d %s", r.status, r.body, tt.status, tt.wantCode)
			}
			if tt.wantField != "" && r.details()["field"] != tt.wantField {
				t.Fatalf("details.field = %v, want %s", r.details()["field"], tt.wantField)
			}
			if n := h.count("activity_event"); n != 0 {
				t.Fatalf("%d events, want none", n)
			}
		})
	}
}

func TestEventsCarryIdsOnly(t *testing.T) {
	h := newHarness(t)
	f := newS5Family(h)
	h.open(f.lola, f.peterToken)
	h.appeared(f.peterToken, f.lola, 1500, "phone")
	h.appeared(h.admin, f.lola, 700, "other")

	rows, err := h.pool.Query(context.Background(),
		"select column_name, data_type from information_schema.columns where table_name = 'activity_event' order by column_name")
	if err != nil {
		t.Fatal(err)
	}
	columns := map[string]string{}
	for rows.Next() {
		var name, kind string
		if err := rows.Scan(&name, &kind); err != nil {
			t.Fatal(err)
		}
		columns[name] = kind
	}
	rows.Close()
	want := map[string]string{
		"id": "uuid", "name": "text", "actor_id": "uuid", "person_id": "uuid",
		"duration_ms": "integer", "device": "text", "occurred_at": "timestamp with time zone",
	}
	if !reflect.DeepEqual(columns, want) {
		t.Fatalf("columns = %v, want only ids, the event name, duration, device and time: %v", columns, want)
	}
	for _, e := range h.eventRows() {
		if !slices.Contains([]string{"profile_opened", "profile_appeared"}, e.name) {
			t.Fatalf("event name %q", e.name)
		}
		if e.device != nil && *e.device != "phone" && *e.device != "other" {
			t.Fatalf("device %q", *e.device)
		}
	}
	var text string
	if err := h.pool.QueryRow(context.Background(), "select coalesce(string_agg(activity_event::text, ' '), '') from activity_event").Scan(&text); err != nil {
		t.Fatal(err)
	}
	for _, private := range []string{"Remedios", "Peter", "example.test", "1941"} {
		if strings.Contains(text, private) {
			t.Fatalf("events hold %q: %s", private, text)
		}
	}
}

func TestActivityIsForTheAdminOnly(t *testing.T) {
	h := newHarness(t)
	f := newS5Family(h)
	for _, token := range []string{f.peterToken, "", relativeToken("stranger@example.test")} {
		r := h.do(http.MethodGet, "/activity", token, nil)
		if r.status != http.StatusNotFound || r.code() != shared.CodeNotFound || r.body["peopleCount"] != nil {
			t.Fatalf("token %q: %d %v, want 404 not_found and no measures", token, r.status, r.body)
		}
	}
}

func TestActivityMeasures(t *testing.T) {
	h := newHarness(t)
	f := newS5Family(h)
	h.open(f.lola, f.peterToken)
	h.open(f.peter, f.peterToken)
	h.open(f.marie, h.admin)

	r := h.activity()
	month := time.Now().In(time.FixedZone("Manila", 8*60*60)).Format("2006-01")
	want := map[string]any{
		"month": month, "peopleCount": float64(12), "relativesWithAccess": float64(3),
		"relativesCameBack": float64(2), "anyActivity": true,
	}
	if !reflect.DeepEqual(r.body, want) {
		t.Fatalf("activity = %v, want %v with no phone load time", r.body, want)
	}

	// The admin's own invitation is not a relative with access.
	h.invite(f.marie, adminEmail)
	h.do(http.MethodGet, "/me", h.admin, nil)
	if r := h.activity(); r.body["relativesWithAccess"] != float64(3) {
		t.Fatalf("with the admin invited: relativesWithAccess = %v, want 3", r.body["relativesWithAccess"])
	}
}

func TestCameBackCountsEveryOpener(t *testing.T) {
	h := newHarness(t)
	f := newS5Family(h)
	h.open(f.lola, f.miaToken)
	before := h.activity()
	h.hide(f.mia)
	after := h.activity()
	if before.body["relativesCameBack"] != float64(2) || after.body["relativesCameBack"] != float64(2) {
		t.Fatalf("came back before and after hiding Mia = %v, %v; want 2 (Lito, Mia) both times", before.body["relativesCameBack"], after.body["relativesCameBack"])
	}
	if before.body["relativesWithAccess"] != float64(3) || after.body["relativesWithAccess"] != float64(2) {
		t.Fatalf("relatives with access before and after = %v, %v; want 3 then 2", before.body["relativesWithAccess"], after.body["relativesWithAccess"])
	}
}

func TestActivityMonthIsPhilippineTime(t *testing.T) {
	h := newHarness(t)
	f := newS5Family(h)
	// Lito's open from the set-up happened today; this test sets its own times.
	if _, err := h.pool.Exec(context.Background(), "delete from activity_event"); err != nil {
		t.Fatal(err)
	}
	// 23:30 on 30 November and 00:30 on 1 December, Philippine time.
	h.clock.setTo(time.Date(2026, 11, 30, 15, 30, 0, 0, time.UTC))
	h.open(f.lola, f.peterToken)
	h.clock.setTo(time.Date(2026, 11, 30, 16, 30, 0, 0, time.UTC))
	h.open(f.lola, f.miaToken)

	h.clock.setTo(time.Date(2026, 12, 10, 4, 0, 0, 0, time.UTC))
	r := h.activity()
	if r.body["month"] != "2026-12" || r.body["relativesCameBack"] != float64(1) {
		t.Fatalf("December: %v, want month 2026-12 and only Mia came back", r.body)
	}
	h.clock.setTo(time.Date(2026, 11, 30, 15, 59, 0, 0, time.UTC))
	if r := h.activity(); r.body["month"] != "2026-11" || r.body["relativesCameBack"] != float64(1) {
		t.Fatalf("November: %v, want month 2026-11 and only Peter came back", r.body)
	}
}

func TestPhoneLoadTime(t *testing.T) {
	h := newHarness(t)
	f := newS5Family(h)
	h.clock.setTo(time.Date(2026, 12, 10, 4, 0, 0, 0, time.UTC))
	if _, has := h.activity().body["phoneAppearP75Ms"]; has {
		t.Fatal("phoneAppearP75Ms with no phone load this month, want it absent")
	}
	for i, ms := range []int{1000, 2000, 3000, 4000} {
		token := []string{f.peterToken, f.miaToken, f.peterToken, f.miaToken}[i]
		mustStatus(t, h.appeared(token, f.lola, ms, "phone"), http.StatusAccepted)
	}
	mustStatus(t, h.appeared(f.peterToken, f.lola, 9000, "other"), http.StatusAccepted)
	mustStatus(t, h.appeared(h.admin, f.lola, 8000, "phone"), http.StatusAccepted)
	// November's slow load is another month.
	h.clock.setTo(time.Date(2026, 11, 20, 4, 0, 0, 0, time.UTC))
	mustStatus(t, h.appeared(f.peterToken, f.lola, 20000, "phone"), http.StatusAccepted)

	h.clock.setTo(time.Date(2026, 12, 24, 4, 0, 0, 0, time.UTC))
	if got := h.activity().body["phoneAppearP75Ms"]; got != float64(3000) {
		t.Fatalf("phoneAppearP75Ms = %v, want 3000", got)
	}
}

func TestNoActivityYet(t *testing.T) {
	h := newHarness(t)
	lola := h.person(map[string]any{"firstName": "Remedios", "livingStatus": "living"})
	mustStatus(t, h.appeared(h.admin, lola, 900, "phone"), http.StatusAccepted)
	r := h.activity()
	if r.body["anyActivity"] != false || r.body["peopleCount"] != float64(1) {
		t.Fatalf("activity = %v, want anyActivity false with only the admin's load times", r.body)
	}
	if _, has := r.body["phoneAppearP75Ms"]; has {
		t.Fatalf("phoneAppearP75Ms = %v, want absent: the admin's loads do not count", r.body["phoneAppearP75Ms"])
	}
	peter := h.person(map[string]any{"firstName": "Peter", "livingStatus": "living"})
	h.invite(peter, "peter@example.test")
	mustStatus(t, h.appeared(h.signInAs("peter@example.test"), lola, 900, "other"), http.StatusAccepted)
	if r := h.activity(); r.body["anyActivity"] != true {
		t.Fatalf("after Peter's load: anyActivity = %v, want true", r.body["anyActivity"])
	}
}

func TestAccessCardLastOpened(t *testing.T) {
	h := newHarness(t)
	f := newS5Family(h)
	if r := h.accessOf(f.peter); r.body["lastOpenedAt"] != nil {
		t.Fatalf("before Peter opens anything: %v, want no lastOpenedAt", r.body)
	}
	at := time.Date(2026, 12, 21, 2, 15, 0, 0, time.UTC)
	h.clock.setTo(at)
	h.open(f.lola, f.peterToken)
	h.clock.setTo(at.Add(-time.Hour))
	h.open(f.lola, f.peterToken)
	mustStatus(t, h.appeared(f.peterToken, f.lola, 900, "phone"), http.StatusAccepted)
	h.clock.setTo(at.Add(time.Hour))
	h.open(f.lola, h.admin)
	if r := h.accessOf(f.peter); r.body["lastOpenedAt"] != at.Format(time.RFC3339) {
		t.Fatalf("lastOpenedAt = %v, want Peter's latest open %s", r.body["lastOpenedAt"], at.Format(time.RFC3339))
	}
	// Lito opened before his removal; the card still says when.
	if r := h.accessOf(f.lito); r.body["status"] != "removed" || r.body["lastOpenedAt"] == nil {
		t.Fatalf("Lito's access = %v, want removed with lastOpenedAt", r.body)
	}
	if r := h.accessOf(f.grace); r.body["lastOpenedAt"] != nil {
		t.Fatalf("Grace's access = %v, want no lastOpenedAt", r.body)
	}
}
