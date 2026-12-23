package httpapi

import (
	"context"

	"github.com/danswater/mygeneology_1/api/internal/apigen"
	"github.com/danswater/mygeneology_1/api/internal/record"
)

// Parent links (story S2). Only the admin may call them; anyone else gets
// not_found (INV-2).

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
