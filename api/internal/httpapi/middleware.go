package httpapi

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/getkin/kin-openapi/routers"
	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/shared"
)

type contextKey int

const (
	requestIDKey contextKey = iota
	tokenKey
)

// Request body limits: a photo may be 20 MB plus the multipart wrapping.
const (
	maxJSONBytes  = 1 << 20
	maxPhotoBytes = 25 << 20
)

func requestID(ctx context.Context) string {
	id, _ := ctx.Value(requestIDKey).(string)
	return id
}

func bearerToken(ctx context.Context) string {
	token, _ := ctx.Value(tokenKey).(string)
	return token
}

// withRequest adds a request id and the bearer token to the context, limits
// the body size, recovers from panics and logs each request by id and status.
func (s *Server) withRequest(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		id := uuid.NewString()
		ctx := context.WithValue(r.Context(), requestIDKey, id)
		if token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer "); ok {
			ctx = context.WithValue(ctx, tokenKey, strings.TrimSpace(token))
		}
		r = r.WithContext(ctx)
		limit := int64(maxJSONBytes)
		if isPhotoUpload(r) {
			limit = maxPhotoBytes
		}
		r.Body = http.MaxBytesReader(w, r.Body, limit)
		rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		w.Header().Set("X-Request-Id", id)
		defer func() {
			if p := recover(); p != nil {
				s.logger.LogAttrs(ctx, slog.LevelError, "panic", slog.String("requestId", id))
				s.writeError(rec, r, errors.New("panic"))
			}
			s.logger.LogAttrs(ctx, slog.LevelInfo, "request",
				slog.String("requestId", id), slog.String("method", r.Method),
				slog.String("route", routeOf(r)), slog.Int("status", rec.status),
				slog.Int64("ms", time.Since(start).Milliseconds()))
		}()
		next.ServeHTTP(rec, r)
	})
}

// withValidation checks every request against api/openapi.yaml before a
// handler runs. A missing or invalid field gives 422 invalid_field naming it.
// A sign-in request always gets the same 202 (AD-15). Photo uploads are
// checked by the photo rules instead, so the 20 MB body is read only once.
func (s *Server) withValidation(spec *openapi3.T, router routers.Router) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if isPhotoUpload(r) {
				next.ServeHTTP(w, r)
				return
			}
			route, params, err := router.FindRoute(r)
			if err != nil {
				s.writeError(w, r, shared.ErrNotFound)
				return
			}
			input := &openapi3filter.RequestValidationInput{
				Request: r, PathParams: params, Route: route,
				Options: &openapi3filter.Options{AuthenticationFunc: openapi3filter.NoopAuthenticationFunc},
			}
			if err := openapi3filter.ValidateRequest(r.Context(), input); err != nil {
				if route.Path == "/sign-in-requests" {
					w.WriteHeader(http.StatusAccepted)
					return
				}
				s.writeError(w, r, validationError(err))
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func validationError(err error) error {
	var maxErr *http.MaxBytesError
	if errors.As(err, &maxErr) {
		return &shared.Error{Status: http.StatusRequestEntityTooLarge, Code: shared.CodeInvalidField, Message: "The request is too large.", Details: map[string]any{"field": "body"}}
	}
	var reqErr *openapi3filter.RequestError
	if errors.As(err, &reqErr) && reqErr.Parameter != nil {
		if reqErr.Parameter.In == openapi3.ParameterInPath {
			return shared.ErrNotFound
		}
		return shared.InvalidField(reqErr.Parameter.Name, "Check this value.")
	}
	var schemaErr *openapi3.SchemaError
	if errors.As(err, &schemaErr) {
		field := strings.Join(fieldPath(schemaErr), ".")
		if field == "" {
			field = "body"
		}
		message := "Check this value."
		if field == "firstName" {
			message = "Enter a first name."
		}
		return shared.InvalidField(field, message)
	}
	return shared.InvalidField("body", "The request could not be read.")
}

// fieldPath is the path to the value a schema error is about. For a missing
// required property the pointer usually ends with its name; for an inline
// body schema it stops at the object, so the first missing name is added.
func fieldPath(schemaErr *openapi3.SchemaError) []string {
	path := schemaErr.JSONPointer()
	object, ok := schemaErr.Value.(map[string]any)
	if schemaErr.SchemaField != "required" || schemaErr.Schema == nil || !ok {
		return path
	}
	for _, name := range schemaErr.Schema.Required {
		if _, has := object[name]; has {
			continue
		}
		if len(path) > 0 && path[len(path)-1] == name {
			return path
		}
		return append(path, name)
	}
	return path
}

func isPhotoUpload(r *http.Request) bool {
	return r.Method == http.MethodPut && strings.HasPrefix(r.URL.Path, "/people/") && strings.HasSuffix(r.URL.Path, "/photo")
}

func routeOf(r *http.Request) string {
	if r.Pattern != "" {
		return r.Pattern
	}
	return "unmatched"
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (s *statusRecorder) WriteHeader(code int) {
	s.status = code
	s.ResponseWriter.WriteHeader(code)
}
