package httpapi

import (
	"context"

	"github.com/danswater/mygeneology_1/api/internal/apigen"
)

// GetActivity returns this month's measures (admin; E01-REQ-33 to E01-REQ-38).
func (s *Server) GetActivity(ctx context.Context, _ apigen.GetActivityRequestObject) (apigen.GetActivityResponseObject, error) {
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	a, err := s.analytics.Activity(ctx, v)
	if err != nil {
		return nil, err
	}
	return apigen.GetActivity200JSONResponse(toActivity(a)), nil
}
