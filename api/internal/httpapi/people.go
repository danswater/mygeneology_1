package httpapi

import (
	"context"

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
