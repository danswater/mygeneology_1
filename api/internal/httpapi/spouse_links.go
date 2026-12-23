package httpapi

import (
	"context"

	"github.com/danswater/mygeneology_1/api/internal/apigen"
	"github.com/danswater/mygeneology_1/api/internal/record"
)

// Spouse links (story S2). Only the admin may call them; anyone else gets
// not_found (INV-2).

// PostSpouseLinks links two spouses (E01-REQ-17).
func (s *Server) PostSpouseLinks(ctx context.Context, req apigen.PostSpouseLinksRequestObject) (apigen.PostSpouseLinksResponseObject, error) {
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	link, err := s.record.LinkSpouses(ctx, v, record.SpouseLinkInput{
		PersonID: req.Body.PersonId,
		SpouseID: req.Body.SpouseId,
		Status:   string(req.Body.Status),
	})
	if err != nil {
		return nil, err
	}
	if !link.Created {
		return apigen.PostSpouseLinks200JSONResponse{Id: &link.ID}, nil
	}
	return apigen.PostSpouseLinks201JSONResponse{Id: &link.ID}, nil
}

// PatchSpouseLinksId marks a spouse link current or former.
func (s *Server) PatchSpouseLinksId(ctx context.Context, req apigen.PatchSpouseLinksIdRequestObject) (apigen.PatchSpouseLinksIdResponseObject, error) { //nolint:revive // generated name.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	if err := s.record.ChangeSpouseLink(ctx, v, req.Id, string(req.Body.Status)); err != nil {
		return nil, err
	}
	return apigen.PatchSpouseLinksId200JSONResponse{Id: &req.Id}, nil
}

// DeleteSpouseLinksId removes a spouse link.
func (s *Server) DeleteSpouseLinksId(ctx context.Context, req apigen.DeleteSpouseLinksIdRequestObject) (apigen.DeleteSpouseLinksIdResponseObject, error) { //nolint:revive // generated name.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	if err := s.record.RemoveSpouseLink(ctx, v, req.Id); err != nil {
		return nil, err
	}
	return apigen.DeleteSpouseLinksId204Response{}, nil
}
