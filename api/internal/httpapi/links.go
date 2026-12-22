package httpapi

import (
	"context"

	"github.com/danswater/mygeneology_1/api/internal/apigen"
	"github.com/danswater/mygeneology_1/api/internal/record"
)

// Parent links, spouse links and the family picker's name lookup (story S2).
// Only the admin may call them; anyone else gets not_found (INV-2).

// PostParentLinks links a parent and a child (E01-REQ-16, E01-REQ-18, E01-REQ-19).
func (s *Server) PostParentLinks(ctx context.Context, req apigen.PostParentLinksRequestObject) (apigen.PostParentLinksResponseObject, error) {
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	link, err := s.record.LinkParent(ctx, v, record.ParentLinkInput{
		ParentID:            req.Body.ParentId,
		ChildID:             req.Body.ChildId,
		Kind:                string(req.Body.Kind),
		AcknowledgeWarnings: req.Body.AcknowledgeWarnings != nil && *req.Body.AcknowledgeWarnings,
	})
	if err != nil {
		return nil, err
	}
	if !link.Created {
		return apigen.PostParentLinks200JSONResponse{Id: &link.ID}, nil
	}
	return apigen.PostParentLinks201JSONResponse{Id: &link.ID}, nil
}

// PatchParentLinksId changes a parent link's kind.
func (s *Server) PatchParentLinksId(ctx context.Context, req apigen.PatchParentLinksIdRequestObject) (apigen.PatchParentLinksIdResponseObject, error) { //nolint:revive // generated name.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	if err := s.record.ChangeParentLink(ctx, v, req.Id, string(req.Body.Kind)); err != nil {
		return nil, err
	}
	return apigen.PatchParentLinksId200JSONResponse{Id: &req.Id}, nil
}

// DeleteParentLinksId removes a parent link.
func (s *Server) DeleteParentLinksId(ctx context.Context, req apigen.DeleteParentLinksIdRequestObject) (apigen.DeleteParentLinksIdResponseObject, error) { //nolint:revive // generated name.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	if err := s.record.RemoveParentLink(ctx, v, req.Id); err != nil {
		return nil, err
	}
	return apigen.DeleteParentLinksId204Response{}, nil
}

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

// GetPeople finds people by name for the admin's family picker. S4 widens it
// to the Search tab.
func (s *Server) GetPeople(ctx context.Context, req apigen.GetPeopleRequestObject) (apigen.GetPeopleResponseObject, error) {
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	results, err := s.record.Search(ctx, v, req.Params.Name)
	if err != nil {
		return nil, err
	}
	out := make(apigen.GetPeople200JSONResponse, 0, len(results))
	for _, r := range results {
		out = append(out, toSearchResult(r))
	}
	return out, nil
}
