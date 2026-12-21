// Package httpapi holds the API's thin HTTP handlers: parse the request, call
// the feature package, write the response. Routes and types come from
// api/openapi.yaml through oapi-codegen (AD-13).
package httpapi

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"mime/multipart"
	"net/http"

	"github.com/getkin/kin-openapi/routers/gorillamux"
	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/apigen"
	"github.com/danswater/mygeneology_1/api/internal/record"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Viewers resolves the viewer from a token.
type Viewers interface {
	Viewer(ctx context.Context, token string) (access.Viewer, error)
	LinkAdminPerson(ctx context.Context, viewer access.Viewer, personID uuid.UUID) error
}

// SignInRequests sends sign-in links.
type SignInRequests interface {
	Request(ctx context.Context, requestID, email string)
}

// Server implements the API.
type Server struct {
	viewers Viewers
	signIn  SignInRequests
	record  *record.Service
	logger  *slog.Logger
}

var _ apigen.StrictServerInterface = (*Server)(nil)

// NewServer builds the handlers.
func NewServer(viewers Viewers, signIn SignInRequests, rec *record.Service, logger *slog.Logger) *Server {
	return &Server{viewers: viewers, signIn: signIn, record: rec, logger: logger}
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

func photoRequestError(err error) error {
	var maxErr *http.MaxBytesError
	if errors.As(err, &maxErr) {
		_, refused := record.ReadPhoto(errReader{err})
		return refused
	}
	return shared.InvalidField("file", "Choose a photo.")
}

type errReader struct{ err error }

func (e errReader) Read([]byte) (int, error) { return 0, e.err }

func (s *Server) viewer(ctx context.Context) (access.Viewer, error) {
	return s.viewers.Viewer(ctx, bearerToken(ctx))
}

// PostSignInRequests always answers 202 (AD-15).
func (s *Server) PostSignInRequests(ctx context.Context, req apigen.PostSignInRequestsRequestObject) (apigen.PostSignInRequestsResponseObject, error) {
	if req.Body != nil {
		s.signIn.Request(ctx, requestID(ctx), string(req.Body.Email))
	}
	return apigen.PostSignInRequests202Response{}, nil
}

// GetMe returns the viewer (E01-REQ-02).
func (s *Server) GetMe(ctx context.Context, _ apigen.GetMeRequestObject) (apigen.GetMeResponseObject, error) {
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	return apigen.GetMe200JSONResponse(toViewer(v)), nil
}

// PutMePerson links the admin to her own person record.
func (s *Server) PutMePerson(ctx context.Context, req apigen.PutMePersonRequestObject) (apigen.PutMePersonResponseObject, error) {
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	if _, err := s.record.Get(ctx, v, req.Body.PersonId); err != nil {
		return nil, err
	}
	if err := s.viewers.LinkAdminPerson(ctx, v, req.Body.PersonId); err != nil {
		return nil, err
	}
	return apigen.PutMePerson204Response{}, nil
}

// PostPeople adds a person.
func (s *Server) PostPeople(ctx context.Context, req apigen.PostPeopleRequestObject) (apigen.PostPeopleResponseObject, error) {
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	p, err := s.record.Create(ctx, v, fromPersonInput(*req.Body))
	if err != nil {
		return nil, err
	}
	return apigen.PostPeople201JSONResponse(toPerson(p)), nil
}

// GetPeopleId returns one person.
func (s *Server) GetPeopleId(ctx context.Context, req apigen.GetPeopleIdRequestObject) (apigen.GetPeopleIdResponseObject, error) { //nolint:revive // name comes from the API description.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	p, err := s.record.Get(ctx, v, req.Id)
	if err != nil {
		return nil, err
	}
	return apigen.GetPeopleId200JSONResponse(toPerson(p)), nil
}

// PatchPeopleId changes a person.
func (s *Server) PatchPeopleId(ctx context.Context, req apigen.PatchPeopleIdRequestObject) (apigen.PatchPeopleIdResponseObject, error) { //nolint:revive // name comes from the API description.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	p, err := s.record.Update(ctx, v, req.Id, fromPersonInput(*req.Body))
	if err != nil {
		return nil, err
	}
	return apigen.PatchPeopleId200JSONResponse(toPerson(p)), nil
}

// PutPeopleIdPhoto stores a new photo.
func (s *Server) PutPeopleIdPhoto(ctx context.Context, req apigen.PutPeopleIdPhotoRequestObject) (apigen.PutPeopleIdPhotoResponseObject, error) { //nolint:revive // name comes from the API description.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	part, err := filePart(req.Body)
	if err != nil {
		return nil, err
	}
	defer func() { _ = part.Close() }()
	links, err := s.record.SetPhoto(ctx, v, req.Id, part)
	if err != nil {
		return nil, err
	}
	return apigen.PutPeopleIdPhoto200JSONResponse(toPhoto(links)), nil
}

// DeletePeopleIdPhoto removes the photo.
func (s *Server) DeletePeopleIdPhoto(ctx context.Context, req apigen.DeletePeopleIdPhotoRequestObject) (apigen.DeletePeopleIdPhotoResponseObject, error) { //nolint:revive // name comes from the API description.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	if err := s.record.RemovePhoto(ctx, v, req.Id); err != nil {
		return nil, err
	}
	return apigen.DeletePeopleIdPhoto204Response{}, nil
}

func filePart(body *multipart.Reader) (*multipart.Part, error) {
	if body == nil {
		return nil, shared.InvalidField("file", "Choose a photo.")
	}
	for {
		part, err := body.NextPart()
		if err != nil {
			var maxErr *http.MaxBytesError
			if errors.As(err, &maxErr) {
				return nil, photoRequestError(err)
			}
			return nil, shared.InvalidField("file", "Choose a photo.")
		}
		if part.FormName() == "file" {
			return part, nil
		}
		_ = part.Close()
	}
}
