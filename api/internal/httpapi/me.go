package httpapi

import (
	"context"

	"github.com/danswater/mygeneology_1/api/internal/apigen"
)

// GetMe returns the viewer (E01-REQ-02). A hidden own person record counts
// as none, and ownRecordHidden says so, so the admin who hid it is sent to
// restore it rather than to add herself again.
func (s *Server) GetMe(ctx context.Context, _ apigen.GetMeRequestObject) (apigen.GetMeResponseObject, error) {
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	ownRecordHidden := false
	if v.PersonID != nil {
		shown, err := s.record.Shown(ctx, *v.PersonID)
		if err != nil {
			return nil, err
		}
		if !shown {
			v.PersonID = nil
			ownRecordHidden = true
		}
	}
	out := toViewer(v)
	if ownRecordHidden {
		out.OwnRecordHidden = &ownRecordHidden
	}
	return apigen.GetMe200JSONResponse(out), nil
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
