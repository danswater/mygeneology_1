package httpapi

import (
	"context"

	"github.com/danswater/mygeneology_1/api/internal/apigen"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Calls that later stories build answer not_found until then, so nothing
// leaks through an unfinished path.

// GetActivity is built in story S5.
func (s *Server) GetActivity(context.Context, apigen.GetActivityRequestObject) (apigen.GetActivityResponseObject, error) {
	return nil, shared.ErrNotFound
}

// PostEventsAppeared is built in story S5.
func (s *Server) PostEventsAppeared(context.Context, apigen.PostEventsAppearedRequestObject) (apigen.PostEventsAppearedResponseObject, error) {
	return nil, shared.ErrNotFound
}

// GetHiddenPeople is built in story S4.
func (s *Server) GetHiddenPeople(context.Context, apigen.GetHiddenPeopleRequestObject) (apigen.GetHiddenPeopleResponseObject, error) {
	return nil, shared.ErrNotFound
}

// PostParentLinks is built in story S2.
func (s *Server) PostParentLinks(context.Context, apigen.PostParentLinksRequestObject) (apigen.PostParentLinksResponseObject, error) {
	return nil, shared.ErrNotFound
}

// DeleteParentLinksId is built in story S2.
func (s *Server) DeleteParentLinksId(context.Context, apigen.DeleteParentLinksIdRequestObject) (apigen.DeleteParentLinksIdResponseObject, error) { //nolint:revive // generated name.
	return nil, shared.ErrNotFound
}

// PatchParentLinksId is built in story S2.
func (s *Server) PatchParentLinksId(context.Context, apigen.PatchParentLinksIdRequestObject) (apigen.PatchParentLinksIdResponseObject, error) { //nolint:revive // generated name.
	return nil, shared.ErrNotFound
}

// GetPeople (search) is built in story S4.
func (s *Server) GetPeople(context.Context, apigen.GetPeopleRequestObject) (apigen.GetPeopleResponseObject, error) {
	return nil, shared.ErrNotFound
}

// DeletePeopleIdAccess is built in story S4.
func (s *Server) DeletePeopleIdAccess(context.Context, apigen.DeletePeopleIdAccessRequestObject) (apigen.DeletePeopleIdAccessResponseObject, error) { //nolint:revive // generated name.
	return nil, shared.ErrNotFound
}

// GetPeopleIdAccess is built in story S3.
func (s *Server) GetPeopleIdAccess(context.Context, apigen.GetPeopleIdAccessRequestObject) (apigen.GetPeopleIdAccessResponseObject, error) { //nolint:revive // generated name.
	return nil, shared.ErrNotFound
}

// PostPeopleIdHide is built in story S4.
func (s *Server) PostPeopleIdHide(context.Context, apigen.PostPeopleIdHideRequestObject) (apigen.PostPeopleIdHideResponseObject, error) { //nolint:revive // generated name.
	return nil, shared.ErrNotFound
}

// PutPeopleIdInvitation is built in story S3.
func (s *Server) PutPeopleIdInvitation(context.Context, apigen.PutPeopleIdInvitationRequestObject) (apigen.PutPeopleIdInvitationResponseObject, error) { //nolint:revive // generated name.
	return nil, shared.ErrNotFound
}

// PostPeopleIdRestore is built in story S4.
func (s *Server) PostPeopleIdRestore(context.Context, apigen.PostPeopleIdRestoreRequestObject) (apigen.PostPeopleIdRestoreResponseObject, error) { //nolint:revive // generated name.
	return nil, shared.ErrNotFound
}

// PostSpouseLinks is built in story S2.
func (s *Server) PostSpouseLinks(context.Context, apigen.PostSpouseLinksRequestObject) (apigen.PostSpouseLinksResponseObject, error) {
	return nil, shared.ErrNotFound
}

// DeleteSpouseLinksId is built in story S2.
func (s *Server) DeleteSpouseLinksId(context.Context, apigen.DeleteSpouseLinksIdRequestObject) (apigen.DeleteSpouseLinksIdResponseObject, error) { //nolint:revive // generated name.
	return nil, shared.ErrNotFound
}

// PatchSpouseLinksId is built in story S2.
func (s *Server) PatchSpouseLinksId(context.Context, apigen.PatchSpouseLinksIdRequestObject) (apigen.PatchSpouseLinksIdResponseObject, error) { //nolint:revive // generated name.
	return nil, shared.ErrNotFound
}
