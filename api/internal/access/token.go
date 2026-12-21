package access

import (
	"context"
	"errors"
	"fmt"

	"github.com/MicahParks/keyfunc/v3"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

// JWKSVerifier checks Supabase access tokens against the project's published
// signing keys (JWKS).
type JWKSVerifier struct {
	keyfunc keyfunc.Keyfunc
	issuer  string
}

// NewJWKSVerifier fetches the signing keys from jwksURL and keeps them fresh
// until ctx ends. issuer is "<SUPABASE_URL>/auth/v1".
func NewJWKSVerifier(ctx context.Context, jwksURL, issuer string) (*JWKSVerifier, error) {
	kf, err := keyfunc.NewDefaultCtx(ctx, []string{jwksURL})
	if err != nil {
		return nil, fmt.Errorf("load signing keys: %w", err)
	}
	return &JWKSVerifier{keyfunc: kf, issuer: issuer}, nil
}

type supabaseClaims struct {
	Email string `json:"email"`
	Role  string `json:"role"`
	jwt.RegisteredClaims
}

// Verify checks the token's signature, expiry, issuer and audience.
func (v *JWKSVerifier) Verify(_ context.Context, token string) (Claims, error) {
	var claims supabaseClaims
	_, err := jwt.ParseWithClaims(token, &claims, v.keyfunc.Keyfunc,
		jwt.WithValidMethods([]string{"ES256", "RS256"}),
		jwt.WithIssuer(v.issuer),
		jwt.WithAudience("authenticated"),
		jwt.WithExpirationRequired(),
	)
	if err != nil {
		return Claims{}, fmt.Errorf("parse token: %w", err)
	}
	if claims.Role != "authenticated" || claims.Email == "" {
		return Claims{}, errors.New("token is not a signed-in user")
	}
	userID, err := uuid.Parse(claims.Subject)
	if err != nil {
		return Claims{}, fmt.Errorf("token subject: %w", err)
	}
	return Claims{UserID: userID, Email: claims.Email}, nil
}
