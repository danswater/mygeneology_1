package httpapi

import (
	"context"

	"github.com/danswater/mygeneology_1/api/internal/apigen"
)

// GetHiddenPeople lists hidden people for the admin (E01-REQ-22, E01-REQ-24).
func (s *Server) GetHiddenPeople(ctx context.Context, _ apigen.GetHiddenPeopleRequestObject) (apigen.GetHiddenPeopleResponseObject, error) {
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	hidden, err := s.record.Hidden(ctx, v)
	if err != nil {
		return nil, err
	}
	out := make(apigen.GetHiddenPeople200JSONResponse, 0, len(hidden))
	for _, h := range hidden {
		out = append(out, toHiddenPerson(h))
	}
	return out, nil
}
