package httpapi_test

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/davidbyttow/govips/v2/vips"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/analytics"
	"github.com/danswater/mygeneology_1/api/internal/httpapi"
	"github.com/danswater/mygeneology_1/api/internal/record"
	"github.com/danswater/mygeneology_1/api/internal/shared"
	"github.com/danswater/mygeneology_1/api/internal/testdb"
)

const adminEmail = "tita.admin@example.test"

func TestMain(m *testing.M) {
	vips.LoggingSettings(nil, vips.LogLevelError)
	if err := vips.Startup(nil); err != nil {
		panic(err)
	}
	code := m.Run()
	vips.Shutdown()
	os.Exit(code)
}

// fakeVerifier accepts tokens of the form "<user id>|<email>", signed in
// just now, or "<user id>|<email>|<unix seconds>", signed in then.
//
// "Just now" is a second ahead: invited_at comes from the database's clock,
// which can run a little ahead of this one, and a claim needs the sign-in to
// follow the invitation (ClaimRelative). A real sign-in follows it by at
// least the email's round trip.
type fakeVerifier struct{}

func (fakeVerifier) Verify(_ context.Context, token string) (access.Claims, error) {
	parts := strings.Split(token, "|")
	if len(parts) < 2 || len(parts) > 3 {
		return access.Claims{}, errors.New("bad token")
	}
	userID, err := uuid.Parse(parts[0])
	if err != nil {
		return access.Claims{}, err
	}
	signedInAt := time.Now().Add(time.Second)
	if len(parts) == 3 {
		unix, err := strconv.ParseInt(parts[2], 10, 64)
		if err != nil {
			return access.Claims{}, err
		}
		signedInAt = time.Unix(unix, 0)
	}
	return access.Claims{UserID: userID, Email: parts[1], SignedInAt: signedInAt}, nil
}

// signedInAt is a token for the same user as token, signed in at t.
func signedInAt(token string, t time.Time) string {
	parts := strings.Split(token, "|")
	return parts[0] + "|" + parts[1] + "|" + strconv.FormatInt(t.Unix(), 10)
}

// fakeSessions records which Supabase users were signed out everywhere; fail
// makes the next calls fail, as a Supabase outage would.
type fakeSessions struct {
	mu    sync.Mutex
	ended []endedSession
	fail  bool
}

type endedSession struct {
	userID *uuid.UUID
	email  string
}

func (f *fakeSessions) EndSessions(_ context.Context, userID *uuid.UUID, email string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.fail {
		return errors.New("auth database unavailable")
	}
	f.ended = append(f.ended, endedSession{userID: userID, email: email})
	return nil
}

func (f *fakeSessions) setFail(fail bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.fail = fail
}

func (f *fakeSessions) endedFor() []endedSession {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]endedSession(nil), f.ended...)
}

type fakeStore struct {
	mu    sync.Mutex
	files map[string][]byte
}

func (f *fakeStore) Upload(_ context.Context, path string, data []byte) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.files[path] = data
	return nil
}

func (f *fakeStore) Delete(_ context.Context, paths []string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, p := range paths {
		delete(f.files, p)
	}
	return nil
}

func (f *fakeStore) Sign(_ context.Context, paths []string) (map[string]string, error) {
	out := map[string]string{}
	for _, p := range paths {
		out[p] = "https://storage.example.test/" + p + "?token=signed"
	}
	return out, nil
}

type fakeSignIn struct {
	mu     sync.Mutex
	emails []string
}

func (f *fakeSignIn) Request(_ context.Context, _ string, email string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.emails = append(f.emails, email)
}

// fakeInviter records invitation emails; fail makes the next sends fail.
type fakeInviter struct {
	mu   sync.Mutex
	sent []string
	fail bool
}

func (f *fakeInviter) Invite(_ context.Context, email string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.fail {
		return errors.New("smtp refused")
	}
	f.sent = append(f.sent, email)
	return nil
}

func (f *fakeInviter) setFail(fail bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.fail = fail
}

func (f *fakeInviter) sentTo() []string {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]string(nil), f.sent...)
}

type harness struct {
	t        *testing.T
	pool     *pgxpool.Pool
	server   *httptest.Server
	store    *fakeStore
	signIn   *fakeSignIn
	inviter  *fakeInviter
	sessions *fakeSessions
	viewers  *access.Service
	record   *record.Service
	events   *analytics.Service
	clock    *fakeClock
	admin    string
}

func newHarness(t *testing.T) *harness {
	t.Helper()
	pool := testdb.New(t)
	return newHarnessWithPool(t, pool)
}

func newHarnessWithPool(t *testing.T, pool *pgxpool.Pool) *harness {
	t.Helper()
	store := &fakeStore{files: map[string][]byte{}}
	signIn := &fakeSignIn{}
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	inviter := &fakeInviter{}
	sessions := &fakeSessions{}
	viewers := access.NewService(pool, fakeVerifier{}, adminEmail)
	removals := access.NewRemovals(viewers, sessions, logger)
	rec := record.NewService(pool, record.NewPhotos(store), removals)
	clock := &fakeClock{}
	events := analytics.NewService(pool, rec, viewers, clock.now)
	invitations := access.NewInvitations(viewers, rec, inviter, removals, events, logger)
	handler, err := httpapi.NewServer(viewers, invitations, signIn, rec, events, logger).Handler()
	if err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(handler)
	t.Cleanup(server.Close)
	return &harness{t: t, pool: pool, server: server, store: store, signIn: signIn, inviter: inviter, sessions: sessions, viewers: viewers, record: rec, events: events, clock: clock, admin: uuid.NewString() + "|" + adminEmail}
}

// fakeClock is analytics' clock: the real time until a test sets one.
type fakeClock struct {
	mu  sync.Mutex
	at  time.Time
	set bool
}

func (c *fakeClock) now() time.Time {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.set {
		return c.at
	}
	return time.Now()
}

func (c *fakeClock) setTo(t time.Time) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.at, c.set = t, true
}

type reply struct {
	status int
	body   map[string]any
}

func (r reply) code() string {
	e, _ := r.body["error"].(map[string]any)
	c, _ := e["code"].(string)
	return c
}

func (r reply) details() map[string]any {
	e, _ := r.body["error"].(map[string]any)
	d, _ := e["details"].(map[string]any)
	return d
}

func (h *harness) do(method, path, token string, body any) reply {
	h.t.Helper()
	var reader io.Reader
	if body != nil {
		data, err := json.Marshal(body)
		if err != nil {
			h.t.Fatal(err)
		}
		reader = bytes.NewReader(data)
	}
	req, err := http.NewRequest(method, h.server.URL+path, reader)
	if err != nil {
		h.t.Fatal(err)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	return h.send(req)
}

func (h *harness) upload(path, token, filename string, data []byte) reply {
	h.t.Helper()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	part, err := w.CreateFormFile("file", filename)
	if err != nil {
		h.t.Fatal(err)
	}
	if _, err := part.Write(data); err != nil {
		h.t.Fatal(err)
	}
	if err := w.Close(); err != nil {
		h.t.Fatal(err)
	}
	req, err := http.NewRequest(http.MethodPut, h.server.URL+path, &buf)
	if err != nil {
		h.t.Fatal(err)
	}
	req.Header.Set("Content-Type", w.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+token)
	return h.send(req)
}

func (h *harness) send(req *http.Request) reply {
	h.t.Helper()
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		h.t.Fatal(err)
	}
	defer func() { _ = resp.Body.Close() }()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		h.t.Fatal(err)
	}
	out := reply{status: resp.StatusCode, body: map[string]any{}}
	if len(data) > 0 {
		if err := json.Unmarshal(data, &out.body); err != nil {
			h.t.Fatalf("decode %s: %v", data, err)
		}
	}
	return out
}

func (h *harness) count(table string) int {
	h.t.Helper()
	var n int
	if err := h.pool.QueryRow(context.Background(), "select count(*) from "+table).Scan(&n); err != nil {
		h.t.Fatal(err)
	}
	return n
}

func TestSignInRequestsAlwaysAccepted(t *testing.T) {
	h := newHarnessWithPool(t, nil)
	tests := []struct {
		name string
		body any
	}{
		{name: "admin email", body: map[string]any{"email": adminEmail}},
		{name: "another address", body: map[string]any{"email": "peter@example.test"}},
		{name: "not an email", body: map[string]any{"email": "nope"}},
		{name: "no email", body: map[string]any{}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := h.do(http.MethodPost, "/sign-in-requests", "", tt.body)
			if r.status != http.StatusAccepted || len(r.body) != 0 {
				t.Fatalf("reply = %d %v, want an empty 202", r.status, r.body)
			}
		})
	}
}

func TestAdminBootstrap(t *testing.T) {
	h := newHarness(t)
	other := uuid.NewString() + "|peter@example.test"

	if r := h.do(http.MethodGet, "/me", other, nil); r.status != 404 || r.code() != shared.CodeNotFound {
		t.Fatalf("another address before the admin: %d %s, want 404 not_found", r.status, r.code())
	}
	r := h.do(http.MethodGet, "/me", h.admin, nil)
	if r.status != 200 || r.body["role"] != "admin" {
		t.Fatalf("admin first sign-in: %d %v, want role admin", r.status, r.body)
	}
	if _, has := r.body["personId"]; has {
		t.Fatal("new admin should have no personId yet")
	}
	if h.count("app_admin") != 1 {
		t.Fatal("want exactly one app_admin row")
	}
	// A second, different user with the admin email never becomes admin.
	second := uuid.NewString() + "|" + adminEmail
	if r := h.do(http.MethodGet, "/me", second, nil); r.status != 404 {
		t.Fatalf("second admin-email user: %d, want 404", r.status)
	}
	if h.count("app_admin") != 1 {
		t.Fatal("want exactly one app_admin row after a second user")
	}
}

func TestConcurrentFirstSignInsMakeOneAdmin(t *testing.T) {
	h := newHarness(t)
	var wg sync.WaitGroup
	statuses := make(chan int, 8)
	for range 8 {
		wg.Go(func() {
			statuses <- h.do(http.MethodGet, "/me", uuid.NewString()+"|"+adminEmail, nil).status
		})
	}
	wg.Wait()
	close(statuses)
	admins := 0
	for s := range statuses {
		if s == 200 {
			admins++
		}
	}
	if admins != 1 || h.count("app_admin") != 1 {
		t.Fatalf("%d users became admin, %d rows; want 1", admins, h.count("app_admin"))
	}
}

func TestSignedOutGetsNoPersonData(t *testing.T) {
	h := newHarness(t)
	created := h.do(http.MethodPost, "/people", h.admin, map[string]any{"firstName": "Remedios"})
	if created.status != 201 {
		t.Fatalf("create: %d %v", created.status, created.body)
	}
	path := fmt.Sprintf("/people/%s", created.body["id"])
	for _, token := range []string{"", "garbage", uuid.NewString() + "|stranger@example.test"} {
		r := h.do(http.MethodGet, path, token, nil)
		if r.status != 404 || r.code() != shared.CodeNotFound || r.body["firstName"] != nil {
			t.Fatalf("token %q: %d %v, want 404 not_found and no person data", token, r.status, r.body)
		}
	}
}

func TestAddYourselfFirst(t *testing.T) {
	h := newHarness(t)
	me := h.do(http.MethodPost, "/people", h.admin, map[string]any{"firstName": "Maria", "lastName": "Reyes", "nickname": "Tita Marie"})
	if r := h.do(http.MethodPut, "/me/person", h.admin, map[string]any{"personId": me.body["id"]}); r.status != 204 {
		t.Fatalf("link: %d %v", r.status, r.body)
	}
	if r := h.do(http.MethodGet, "/me", h.admin, nil); r.body["personId"] != me.body["id"] {
		t.Fatalf("GET /me personId = %v, want %v", r.body["personId"], me.body["id"])
	}
	if r := h.do(http.MethodPut, "/me/person", h.admin, map[string]any{"personId": uuid.NewString()}); r.status != 404 {
		t.Fatalf("link a missing person: %d, want 404", r.status)
	}
}

func TestAddPerson(t *testing.T) {
	h := newHarness(t)
	lola := map[string]any{
		"firstName": "Remedios", "middleName": "Cruz", "lastName": "Reyes", "nickname": "Lola Medy",
		"birth":        map[string]any{"year": 1941, "about": true},
		"livingStatus": "living",
		"address":      map[string]any{"line": "Purok 3, Dao District", "city": "Tagbilaran", "country": "Philippines"},
	}
	r := h.do(http.MethodPost, "/people", h.admin, lola)
	if r.status != 201 {
		t.Fatalf("create: %d %v", r.status, r.body)
	}
	if r.body["sex"] != "unknown" {
		t.Fatalf("sex = %v, want unknown", r.body["sex"])
	}
	got := h.do(http.MethodGet, fmt.Sprintf("/people/%s", r.body["id"]), h.admin, nil)
	birth, _ := got.body["birth"].(map[string]any)
	if birth["year"] != float64(1941) || birth["about"] != true || birth["month"] != nil || birth["day"] != nil {
		t.Fatalf("birth = %v, want about 1941 with no month or day", birth)
	}
	addr, _ := got.body["address"].(map[string]any)
	if got.body["middleName"] != "Cruz" || got.body["nickname"] != "Lola Medy" || addr["line"] != "Purok 3, Dao District" || got.body["livingStatus"] != "living" {
		t.Fatalf("person = %v", got.body)
	}
}

func TestSaveRules(t *testing.T) {
	h := newHarness(t)
	tests := []struct {
		name      string
		body      map[string]any
		wantCode  string
		wantField string
	}{
		{name: "empty first name", body: map[string]any{"firstName": ""}, wantCode: shared.CodeInvalidField, wantField: "firstName"},
		{name: "spaces as first name", body: map[string]any{"firstName": "   "}, wantCode: shared.CodeInvalidField, wantField: "firstName"},
		{name: "no first name", body: map[string]any{"lastName": "Reyes"}, wantCode: shared.CodeInvalidField, wantField: "firstName"},
		{name: "day without month", body: map[string]any{"firstName": "Ana", "birth": map[string]any{"year": 1941, "day": 12, "about": false}}, wantCode: shared.CodeInvalidField, wantField: "birth.month"},
		{name: "month 13", body: map[string]any{"firstName": "Ana", "birth": map[string]any{"year": 1941, "month": 13, "about": false}}, wantCode: shared.CodeInvalidField, wantField: "birth.month"},
		{name: "unknown sex", body: map[string]any{"firstName": "Ana", "sex": "other"}, wantCode: shared.CodeInvalidField, wantField: "sex"},
		{name: "death before birth", body: map[string]any{"firstName": "Tomas", "birth": map[string]any{"year": 1950, "about": false}, "death": map[string]any{"year": 1940, "about": false}}, wantCode: shared.CodeDeathBeforeBirth},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := h.do(http.MethodPost, "/people", h.admin, tt.body)
			if r.status != 422 || r.code() != tt.wantCode {
				t.Fatalf("reply = %d %v, want 422 %s", r.status, r.body, tt.wantCode)
			}
			if tt.wantField != "" && r.details()["field"] != tt.wantField {
				t.Fatalf("details.field = %v, want %s", r.details()["field"], tt.wantField)
			}
			if n := h.count("person"); n != 0 {
				t.Fatalf("%d people saved, want none", n)
			}
		})
	}
}

func TestDeathDate(t *testing.T) {
	h := newHarness(t)
	r := h.do(http.MethodPost, "/people", h.admin, map[string]any{"firstName": "Fernando", "livingStatus": "living", "death": map[string]any{"year": 2020, "about": false}})
	if r.status != 201 || r.body["livingStatus"] != "deceased" {
		t.Fatalf("reply = %d %v, want deceased", r.status, r.body)
	}
	r = h.do(http.MethodPost, "/people", h.admin, map[string]any{"firstName": "Pacita", "birth": map[string]any{"year": 1941, "about": false}, "death": map[string]any{"year": 1941, "month": 3, "about": false}})
	if r.status != 201 {
		t.Fatalf("birth 1941, death March 1941: %d %v, want saved", r.status, r.body)
	}
}

func TestPossibleDuplicate(t *testing.T) {
	h := newHarness(t)
	richard := map[string]any{"firstName": "Richard", "lastName": "Santos", "sex": "male", "birth": map[string]any{"year": 1969, "month": 2, "day": 2, "about": false}}
	first := h.do(http.MethodPost, "/people", h.admin, richard)
	if first.status != 201 {
		t.Fatalf("first Richard: %d %v", first.status, first.body)
	}
	again := map[string]any{"firstName": "RICHÁRD", "lastName": "santos", "birth": map[string]any{"year": 1969, "about": true}}
	r := h.do(http.MethodPost, "/people", h.admin, again)
	if r.status != 409 || r.code() != shared.CodePossibleDuplicate {
		t.Fatalf("second Richard: %d %v, want 409 possible_duplicate", r.status, r.body)
	}
	matches, _ := r.details()["matches"].([]any)
	match, _ := matches[0].(map[string]any)
	if len(matches) != 1 || match["id"] != first.body["id"] || match["name"] != "Richard Santos" || match["sex"] != "male" {
		t.Fatalf("matches = %v, want the first Richard", matches)
	}
	if h.count("person") != 1 {
		t.Fatal("the warning should save nothing")
	}
	again["acknowledgeWarnings"] = true
	if r := h.do(http.MethodPost, "/people", h.admin, again); r.status != 201 {
		t.Fatalf("keep adding: %d %v, want 201", r.status, r.body)
	}
	if r := h.do(http.MethodPost, "/people", h.admin, map[string]any{"firstName": "Richard", "lastName": "Santos"}); r.status != 201 {
		t.Fatalf("no birth year: %d, want 201 with no match", r.status)
	}
}

func TestPossibleDuplicateOnEdit(t *testing.T) {
	h := newHarness(t)
	birth := map[string]any{"year": 1969, "about": false}
	first := h.do(http.MethodPost, "/people", h.admin, map[string]any{"firstName": "Richard", "lastName": "Santos", "sex": "male", "birth": birth})
	other := h.do(http.MethodPost, "/people", h.admin, map[string]any{"firstName": "Ricardo", "lastName": "Santos", "birth": birth})
	path := fmt.Sprintf("/people/%s", other.body["id"])

	// Saving a person unchanged never matches themself.
	if r := h.do(http.MethodPatch, path, h.admin, map[string]any{"firstName": "Ricardo", "lastName": "Santos", "birth": birth}); r.status != 200 {
		t.Fatalf("unchanged edit: %d %v, want 200", r.status, r.body)
	}
	rename := map[string]any{"firstName": "richard", "lastName": "Santos", "birth": birth}
	r := h.do(http.MethodPatch, path, h.admin, rename)
	if r.status != 409 || r.code() != shared.CodePossibleDuplicate {
		t.Fatalf("edit into a match: %d %v, want 409 possible_duplicate", r.status, r.body)
	}
	matches, _ := r.details()["matches"].([]any)
	match, _ := matches[0].(map[string]any)
	if len(matches) != 1 || match["id"] != first.body["id"] {
		t.Fatalf("matches = %v, want the first Richard only", matches)
	}
	if got := h.do(http.MethodGet, path, h.admin, nil); got.body["firstName"] != "Ricardo" {
		t.Fatal("the warning should save nothing")
	}
	rename["acknowledgeWarnings"] = true
	if r := h.do(http.MethodPatch, path, h.admin, rename); r.status != 200 || r.body["firstName"] != "richard" {
		t.Fatalf("keep going: %d %v, want 200", r.status, r.body)
	}
}

func TestEditEveryField(t *testing.T) {
	h := newHarness(t)
	created := h.do(http.MethodPost, "/people", h.admin, map[string]any{"firstName": "Richard", "lastName": "Santos", "nickname": "Chard", "birth": map[string]any{"year": 1969, "about": false}})
	path := fmt.Sprintf("/people/%s", created.body["id"])
	edit := map[string]any{
		"firstName": "Ricardo", "middleName": "Lim", "lastName": "Santos-Reyes", "nickname": "Ricky", "sex": "male",
		"birth":        map[string]any{"year": 1968, "month": 12, "day": 30, "about": false},
		"death":        map[string]any{"year": 2025, "month": 6, "about": true},
		"livingStatus": "living",
		"address":      map[string]any{"line": "12 Rose St", "city": "Melbourne", "country": "Australia"},
	}
	r := h.do(http.MethodPatch, path, h.admin, edit)
	if r.status != 200 {
		t.Fatalf("edit: %d %v", r.status, r.body)
	}
	got := h.do(http.MethodGet, path, h.admin, nil).body
	death, _ := got["death"].(map[string]any)
	addr, _ := got["address"].(map[string]any)
	if got["firstName"] != "Ricardo" || got["middleName"] != "Lim" || got["lastName"] != "Santos-Reyes" || got["nickname"] != "Ricky" ||
		got["sex"] != "male" || got["livingStatus"] != "deceased" || death["month"] != float64(6) || death["about"] != true || addr["city"] != "Melbourne" {
		t.Fatalf("after edit = %v", got)
	}
	// Clearing a field removes it.
	r = h.do(http.MethodPatch, path, h.admin, map[string]any{"firstName": "Ricardo"})
	if _, has := r.body["nickname"]; has || r.body["death"] != nil {
		t.Fatalf("after clearing = %v", r.body)
	}
	if r := h.do(http.MethodPatch, path, h.admin, map[string]any{"firstName": ""}); r.status != 422 || r.details()["field"] != "firstName" {
		t.Fatalf("edit with empty first name: %d %v", r.status, r.body)
	}
	if r := h.do(http.MethodPatch, "/people/"+uuid.NewString(), h.admin, map[string]any{"firstName": "Ana"}); r.status != 404 {
		t.Fatalf("edit a missing person: %d, want 404", r.status)
	}
}

func TestPhotoLimits(t *testing.T) {
	h := newHarness(t)
	created := h.do(http.MethodPost, "/people", h.admin, map[string]any{"firstName": "Remedios"})
	path := fmt.Sprintf("/people/%s/photo", created.body["id"])
	heic, err := os.ReadFile("../record/testdata/rotated-gps.heic")
	if err != nil {
		t.Fatal(err)
	}
	jpeg, err := os.ReadFile("../record/testdata/rotated-gps.jpg")
	if err != nil {
		t.Fatal(err)
	}
	tests := []struct {
		name       string
		filename   string
		data       []byte
		wantReason string
	}{
		{name: "21 MB jpeg", filename: "big.jpg", data: append(append([]byte{}, jpeg...), make([]byte, 21<<20)...), wantReason: record.ReasonTooLarge},
		{name: "gif", filename: "photo.gif", data: []byte("GIF89a\x01\x00\x01\x00\x00\x00\x00;"), wantReason: record.ReasonWrongType},
		{name: "jpeg named .png", filename: "photo.png", data: jpeg},
		{name: "heic", filename: "IMG_0001.HEIC", data: heic},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := h.upload(path, h.admin, tt.filename, tt.data)
			if tt.wantReason != "" {
				if r.status != 422 || r.code() != shared.CodePhotoRefused || r.details()["reason"] != tt.wantReason {
					t.Fatalf("reply = %d %v, want 422 photo_refused %s", r.status, r.body, tt.wantReason)
				}
				return
			}
			if r.status != 200 || r.body["large"] == nil || r.body["thumb"] == nil {
				t.Fatalf("reply = %d %v, want signed links", r.status, r.body)
			}
		})
	}
	// Only the latest photo's two JPEGs remain.
	h.store.mu.Lock()
	files := len(h.store.files)
	h.store.mu.Unlock()
	if files != 2 {
		t.Fatalf("%d stored files, want 2", files)
	}
	if r := h.do(http.MethodDelete, path, h.admin, nil); r.status != 204 {
		t.Fatalf("remove: %d", r.status)
	}
	if len(h.store.files) != 0 {
		t.Fatal("remove left files")
	}
}

func TestDatabaseUnavailable(t *testing.T) {
	pool, err := pgxpool.New(context.Background(), "postgresql://postgres:postgres@127.0.0.1:1/postgres?connect_timeout=1")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	h := newHarnessWithPool(t, pool)
	r := h.do(http.MethodGet, "/me", h.admin, nil)
	if r.status != 503 || r.code() != shared.CodeDatabaseUnavailable {
		t.Fatalf("reply = %d %v, want 503 database_unavailable", r.status, r.body)
	}
	msg, _ := r.body["error"].(map[string]any)["message"].(string)
	if strings.Contains(msg, "127.0.0.1") || strings.Contains(strings.ToLower(msg), "dial") {
		t.Fatalf("message leaks detail: %q", msg)
	}
}
