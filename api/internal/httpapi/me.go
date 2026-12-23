package httpapi

import (
	"context"

	"github.com/danswater/mygeneology_1/api/internal/apigen"
)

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
