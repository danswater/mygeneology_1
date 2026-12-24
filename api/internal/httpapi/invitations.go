package httpapi

import (
	"context"

	"github.com/danswater/mygeneology_1/api/internal/apigen"
)

// PutPeopleIdInvitation invites a living person (E01-REQ-04 to E01-REQ-06).
func (s *Server) PutPeopleIdInvitation(ctx context.Context, req apigen.PutPeopleIdInvitationRequestObject) (apigen.PutPeopleIdInvitationResponseObject, error) { //nolint:revive // name comes from the API description.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	a, err := s.invitations.Invite(ctx, v, req.Id, string(req.Body.Email))
	if err != nil {
		return nil, err
	}
	return apigen.PutPeopleIdInvitation200JSONResponse(toAccess(a)), nil
}

// GetPeopleIdAccess returns one person's access state (admin).
func (s *Server) GetPeopleIdAccess(ctx context.Context, req apigen.GetPeopleIdAccessRequestObject) (apigen.GetPeopleIdAccessResponseObject, error) { //nolint:revive // name comes from the API description.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	a, err := s.invitations.Access(ctx, v, req.Id)
	if err != nil {
		return nil, err
	}
	return apigen.GetPeopleIdAccess200JSONResponse(toAccess(a)), nil
}

// DeletePeopleIdAccess removes a relative's access (E01-REQ-08).
func (s *Server) DeletePeopleIdAccess(ctx context.Context, req apigen.DeletePeopleIdAccessRequestObject) (apigen.DeletePeopleIdAccessResponseObject, error) { //nolint:revive // name comes from the API description.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	if err := s.invitations.Remove(ctx, v, req.Id); err != nil {
		return nil, err
	}
	return apigen.DeletePeopleIdAccess204Response{}, nil
}
