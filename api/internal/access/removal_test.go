package access

import (
	"context"
	"encoding/json"
	"os"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/testdb"
)

// TestAuthSessionsEndsEverySession runs the real delete against the columns
// authsql/schema.sql declares for Supabase Auth's tables.
func TestAuthSessionsEndsEverySession(t *testing.T) {
	pool := testdb.New(t)
	ctx := context.Background()
	schema, err := os.ReadFile("authsql/schema.sql")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, string(schema)); err != nil {
		t.Fatalf("create auth stub: %v", err)
	}
	peter, grace, other := uuid.New(), uuid.New(), uuid.New()
	for _, u := range []struct {
		id    uuid.UUID
		email string
	}{{peter, "peter@example.com"}, {grace, "Grace@Example.com"}, {other, "other@example.com"}} {
		if _, err := pool.Exec(ctx, "insert into auth.users (id, email) values ($1, $2)", u.id, u.email); err != nil {
			t.Fatal(err)
		}
		for range 2 {
			if _, err := pool.Exec(ctx, "insert into auth.sessions (id, user_id) values ($1, $2)", uuid.New(), u.id); err != nil {
				t.Fatal(err)
			}
		}
	}
	sessions := NewAuthSessions(pool)
	count := func(user uuid.UUID) int {
		var n int
		if err := pool.QueryRow(ctx, "select count(*) from auth.sessions where user_id = $1", user).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return n
	}

	// By user id: a signed-in relative.
	if err := sessions.EndSessions(ctx, &peter, "peter@example.com"); err != nil {
		t.Fatal(err)
	}
	// By address in any case: a relative who never reached the API.
	if err := sessions.EndSessions(ctx, nil, " grace@example.COM "); err != nil {
		t.Fatal(err)
	}
	if count(peter) != 0 || count(grace) != 0 {
		t.Fatalf("sessions left: Peter %d, Grace %d, want none", count(peter), count(grace))
	}
	if count(other) != 2 {
		t.Fatalf("another user's sessions = %d, want both kept", count(other))
	}
}

func TestSignedInAt(t *testing.T) {
	issued := time.Unix(1_800_000_500, 0)
	tests := []struct {
		name   string
		claims supabaseClaims
		want   time.Time
	}{
		{
			name: "latest sign-in in amr, not the refresh time",
			claims: supabaseClaims{
				AMR:              []amrEntry{{Timestamp: 1_800_000_000}, {Timestamp: 1_800_000_100}},
				RegisteredClaims: jwt.RegisteredClaims{IssuedAt: jwt.NewNumericDate(issued)},
			},
			want: time.Unix(1_800_000_100, 0),
		},
		{
			name:   "no amr: when the token was issued",
			claims: supabaseClaims{RegisteredClaims: jwt.RegisteredClaims{IssuedAt: jwt.NewNumericDate(issued)}},
			want:   issued,
		},
		{name: "neither: never, so no first sign-in counts", claims: supabaseClaims{}, want: time.Time{}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.claims.signedInAt(); !got.Equal(tt.want) {
				t.Fatalf("signedInAt = %v, want %v", got, tt.want)
			}
		})
	}
}

// TestSignedInAtFromASupabaseToken reads the claims as a refreshed Supabase
// access token carries them, so the amr field names are checked too.
func TestSignedInAtFromASupabaseToken(t *testing.T) {
	payload := `{
		"sub": "6f1c2a44-1d3e-4b8a-9c55-2f7e0d9b1a10",
		"email": "peter@example.com",
		"role": "authenticated",
		"iat": 1800003000,
		"amr": [{"method": "otp", "timestamp": 1800000000}]
	}`
	var claims supabaseClaims
	if err := json.Unmarshal([]byte(payload), &claims); err != nil {
		t.Fatal(err)
	}
	if got, want := claims.signedInAt(), time.Unix(1_800_000_000, 0); !got.Equal(want) {
		t.Fatalf("signedInAt = %v, want the sign-in %v, not the refresh", got, want)
	}
}
