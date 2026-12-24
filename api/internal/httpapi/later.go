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
