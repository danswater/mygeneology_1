package httpapi

import (
	"context"

	"github.com/danswater/mygeneology_1/api/internal/analytics"
	"github.com/danswater/mygeneology_1/api/internal/apigen"
)

// PostEventsAppeared records how long a profile took to appear (E01-REQ-37; AD-20).
func (s *Server) PostEventsAppeared(ctx context.Context, req apigen.PostEventsAppearedRequestObject) (apigen.PostEventsAppearedResponseObject, error) {
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	in := analytics.Appeared{PersonID: req.Body.PersonId, DurationMs: req.Body.DurationMs, Device: string(req.Body.Device)}
	if err := s.analytics.ProfileAppeared(ctx, v, in); err != nil {
		return nil, err
	}
	return apigen.PostEventsAppeared202Response{}, nil
}
