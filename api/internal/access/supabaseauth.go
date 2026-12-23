package access

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
)

// SupabaseAuth calls Supabase Auth with the project's secret key. Only the Go
// API holds that key (AD-2, AD-15).
type SupabaseAuth struct {
	baseURL   string
	secretKey string
	client    *http.Client
}

// NewSupabaseAuth builds the client. baseURL is SUPABASE_URL.
func NewSupabaseAuth(baseURL, secretKey string, client *http.Client) *SupabaseAuth {
	return &SupabaseAuth{baseURL: strings.TrimRight(baseURL, "/"), secretKey: secretKey, client: client}
}

// EnsureUser creates a confirmed user for email unless one exists.
func (a *SupabaseAuth) EnsureUser(ctx context.Context, email string) error {
	status, body, err := a.post(ctx, "/auth/v1/admin/users", map[string]any{"email": email, "email_confirm": true})
	if err != nil {
		return err
	}
	if status/100 == 2 {
		return nil
	}
	if errorCode(body) == "email_exists" {
		return nil
	}
	return fmt.Errorf("create auth user: status %d", status)
}

func errorCode(body []byte) string {
	var reply struct {
		ErrorCode string `json:"error_code"`
	}
	if json.Unmarshal(body, &reply) != nil {
		return ""
	}
	return reply.ErrorCode
}

// Invite asks Supabase Auth to create the user and email the invitation
// template (AD-15). A user who already exists, such as a relative invited again
// or the admin inviting herself, gets the sign-in link email instead, since
// Supabase sends invitations only to new users.
func (a *SupabaseAuth) Invite(ctx context.Context, email string) error {
	status, body, err := a.post(ctx, "/auth/v1/invite", map[string]any{"email": email})
	if err != nil {
		return err
	}
	if status/100 == 2 {
		return nil
	}
	if errorCode(body) == "email_exists" {
		return a.SendSignInLink(ctx, email)
	}
	return fmt.Errorf("send invitation: status %d", status)
}

// SendSignInLink asks Supabase Auth to email a sign-in link to an existing user.
func (a *SupabaseAuth) SendSignInLink(ctx context.Context, email string) error {
	status, _, err := a.post(ctx, "/auth/v1/otp", map[string]any{"email": email, "create_user": false})
	if err != nil {
		return err
	}
	if status/100 != 2 {
		return fmt.Errorf("send sign-in link: status %d", status)
	}
	return nil
}

func (a *SupabaseAuth) post(ctx context.Context, path string, payload any) (int, []byte, error) {
	data, err := json.Marshal(payload)
	if err != nil {
		return 0, nil, fmt.Errorf("encode %s: %w", path, err)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, a.baseURL+path, bytes.NewReader(data))
	if err != nil {
		return 0, nil, fmt.Errorf("build %s: %w", path, err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("apikey", a.secretKey)
	resp, err := a.client.Do(req)
	if err != nil {
		return 0, nil, fmt.Errorf("call %s: %w", path, err)
	}
	defer func() { _ = resp.Body.Close() }()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 64<<10))
	if err != nil {
		return 0, nil, fmt.Errorf("read %s: %w", path, err)
	}
	return resp.StatusCode, body, nil
}
