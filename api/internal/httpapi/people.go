package httpapi

import (
	"context"
	"log/slog"

	"github.com/danswater/mygeneology_1/api/internal/apigen"
)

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

// GetPeopleId returns one person, and records a relative's open of it
// (E01-REQ-35). A refused request records nothing. The profile matters more
// than the count, so an open that fails to record is logged, not returned.
func (s *Server) GetPeopleId(ctx context.Context, req apigen.GetPeopleIdRequestObject) (apigen.GetPeopleIdResponseObject, error) { //nolint:revive // name comes from the API description.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	p, err := s.record.Get(ctx, v, req.Id)
	if err != nil {
		return nil, err
	}
	if err := s.analytics.ProfileOpened(ctx, v, req.Id); err != nil {
		s.logger.LogAttrs(ctx, slog.LevelError, "open not recorded",
			slog.String("requestId", requestID(ctx)), slog.String("personId", req.Id.String()), slog.String("code", errorCode(err)))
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

// GetPeople finds shown people by name, for search and the family picker.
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

// PostPeopleIdHide hides a person and ends their access (E01-REQ-22, E01-REQ-23).
func (s *Server) PostPeopleIdHide(ctx context.Context, req apigen.PostPeopleIdHideRequestObject) (apigen.PostPeopleIdHideResponseObject, error) { //nolint:revive // name comes from the API description.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	if err := s.record.Hide(ctx, v, req.Id); err != nil {
		return nil, err
	}
	return apigen.PostPeopleIdHide204Response{}, nil
}

// PostPeopleIdRestore restores a hidden person (E01-REQ-24).
func (s *Server) PostPeopleIdRestore(ctx context.Context, req apigen.PostPeopleIdRestoreRequestObject) (apigen.PostPeopleIdRestoreResponseObject, error) { //nolint:revive // name comes from the API description.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	if err := s.record.Restore(ctx, v, req.Id); err != nil {
		return nil, err
	}
	return apigen.PostPeopleIdRestore204Response{}, nil
}
