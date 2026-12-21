package record

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
)

// PhotoLinkSeconds is how long a signed photo link works (AD-18).
const PhotoLinkSeconds = 3600

// SupabaseStorage keeps photos in the private person-photos bucket, using the
// project's secret key, which only the Go API holds (AD-2).
type SupabaseStorage struct {
	baseURL   string
	publicURL string
	secretKey string
	bucket    string
	client    *http.Client
}

// NewSupabaseStorage builds the storage client. baseURL is SUPABASE_URL;
// publicURL is the address phones use to load signed links, usually the same.
func NewSupabaseStorage(baseURL, publicURL, secretKey, bucket string, client *http.Client) *SupabaseStorage {
	return &SupabaseStorage{
		baseURL:   strings.TrimRight(baseURL, "/"),
		publicURL: strings.TrimRight(publicURL, "/"),
		secretKey: secretKey,
		bucket:    bucket,
		client:    client,
	}
}

// Upload writes one JPEG, replacing any file at path.
func (s *SupabaseStorage) Upload(ctx context.Context, path string, jpeg []byte) error {
	req, err := s.request(ctx, http.MethodPost, "/storage/v1/object/"+s.bucket+"/"+path, bytes.NewReader(jpeg))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "image/jpeg")
	req.Header.Set("x-upsert", "true")
	req.Header.Set("Cache-Control", "private, max-age=3600")
	_, err = s.do(req, "upload photo")
	return err
}

// Delete removes files; missing files are ignored.
func (s *SupabaseStorage) Delete(ctx context.Context, paths []string) error {
	body, err := json.Marshal(map[string]any{"prefixes": paths})
	if err != nil {
		return fmt.Errorf("encode delete: %w", err)
	}
	req, err := s.request(ctx, http.MethodDelete, "/storage/v1/object/"+s.bucket, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	_, err = s.do(req, "delete photos")
	return err
}

// Sign returns 1-hour signed links for paths, in one batch call.
func (s *SupabaseStorage) Sign(ctx context.Context, paths []string) (map[string]string, error) {
	body, err := json.Marshal(map[string]any{"expiresIn": PhotoLinkSeconds, "paths": paths})
	if err != nil {
		return nil, fmt.Errorf("encode sign: %w", err)
	}
	req, err := s.request(ctx, http.MethodPost, "/storage/v1/object/sign/"+s.bucket, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	data, err := s.do(req, "sign photos")
	if err != nil {
		return nil, err
	}
	var signed []struct {
		Path      string  `json:"path"`
		SignedURL *string `json:"signedURL"`
	}
	if err := json.Unmarshal(data, &signed); err != nil {
		return nil, fmt.Errorf("decode signed links: %w", err)
	}
	links := make(map[string]string, len(signed))
	for _, item := range signed {
		if item.SignedURL != nil {
			links[item.Path] = s.publicURL + "/storage/v1" + *item.SignedURL
		}
	}
	return links, nil
}

func (s *SupabaseStorage) request(ctx context.Context, method, path string, body io.Reader) (*http.Request, error) {
	req, err := http.NewRequestWithContext(ctx, method, s.baseURL+path, body)
	if err != nil {
		return nil, fmt.Errorf("build storage request: %w", err)
	}
	req.Header.Set("apikey", s.secretKey)
	return req, nil
}

func (s *SupabaseStorage) do(req *http.Request, op string) ([]byte, error) {
	resp, err := s.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("%s: %w", op, err)
	}
	defer func() { _ = resp.Body.Close() }()
	data, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return nil, fmt.Errorf("%s: read reply: %w", op, err)
	}
	if resp.StatusCode/100 != 2 {
		return nil, fmt.Errorf("%s: status %d", op, resp.StatusCode)
	}
	return data, nil
}
