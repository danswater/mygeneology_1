// Package httpapi holds the API's thin HTTP handlers: parse the request, call
// the feature package, write the response. Routes and types come from
// api/openapi.yaml through oapi-codegen (AD-13). This file holds the server's
// construction and routing; each resource's handlers sit in its own file (BP-5).
package httpapi

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"

	"github.com/getkin/kin-openapi/routers/gorillamux"
	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/analytics"
	"github.com/danswater/mygeneology_1/api/internal/apigen"
	"github.com/danswater/mygeneology_1/api/internal/record"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Viewers resolves the viewer from a token.
type Viewers interface {
	Viewer(ctx context.Context, token string) (access.Viewer, error)
	LinkAdminPerson(ctx context.Context, viewer access.Viewer, personID uuid.UUID) error
}

// Invitations invites people, reads their access and removes it (AD-15, AD-16).
type Invitations interface {
	Invite(ctx context.Context, viewer access.Viewer, personID uuid.UUID, email string) (access.Access, error)
	Access(ctx context.Context, viewer access.Viewer, personID uuid.UUID) (access.Access, error)
	Remove(ctx context.Context, viewer access.Viewer, personID uuid.UUID) error
}

// SignInRequests sends sign-in links.
type SignInRequests interface {
	Request(ctx context.Context, requestID, email string)
}

// Server implements the API.
type Server struct {
	viewers     Viewers
	invitations Invitations
	signIn      SignInRequests
	record      *record.Service
	analytics   *analytics.Service
	logger      *slog.Logger
}

var _ apigen.StrictServerInterface = (*Server)(nil)

// NewServer builds the handlers.
func NewServer(viewers Viewers, invitations Invitations, signIn SignInRequests, rec *record.Service, events *analytics.Service, logger *slog.Logger) *Server {
	return &Server{viewers: viewers, invitations: invitations, signIn: signIn, record: rec, analytics: events, logger: logger}
}

// Handler returns the API's http.Handler with validation and logging.
func (s *Server) Handler() (http.Handler, error) {
	spec, err := apigen.GetSpec()
	if err != nil {
		return nil, fmt.Errorf("load api description: %w", err)
	}
	spec.Servers = nil
	router, err := gorillamux.NewRouter(spec)
	if err != nil {
		return nil, fmt.Errorf("build validation router: %w", err)
	}
	strict := apigen.NewStrictHandlerWithOptions(s, nil, apigen.StrictHTTPServerOptions{
		RequestErrorHandlerFunc: func(w http.ResponseWriter, r *http.Request, err error) {
			if r.URL.Path == "/sign-in-requests" {
				// The same reply for every sign-in request, even a malformed one (AD-15).
				w.WriteHeader(http.StatusAccepted)
				return
			}
			if isPhotoUpload(r) {
				s.writeError(w, r, photoRequestError(err))
				return
			}
			s.writeError(w, r, shared.InvalidField("body", "The request could not be read."))
		},
		ResponseErrorHandlerFunc: s.writeError,
	})
	mux := http.NewServeMux()
	routes := apigen.HandlerWithOptions(strict, apigen.StdHTTPServerOptions{
		BaseRouter: mux,
		ErrorHandlerFunc: func(w http.ResponseWriter, r *http.Request, _ error) {
			// A malformed id in the path is a missing person.
			s.writeError(w, r, shared.ErrNotFound)
		},
	})
	return s.withRequest(s.withValidation(spec, router)(routes)), nil
}

func (s *Server) viewer(ctx context.Context) (access.Viewer, error) {
	return s.viewers.Viewer(ctx, bearerToken(ctx))
}
