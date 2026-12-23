package httpapi

import (
	"context"

	"github.com/danswater/mygeneology_1/api/internal/apigen"
)

// PostSignInRequests always answers 202 (AD-15).
func (s *Server) PostSignInRequests(ctx context.Context, req apigen.PostSignInRequestsRequestObject) (apigen.PostSignInRequestsResponseObject, error) {
	if req.Body != nil {
		s.signIn.Request(ctx, requestID(ctx), string(req.Body.Email))
	}
	return apigen.PostSignInRequests202Response{}, nil
}
