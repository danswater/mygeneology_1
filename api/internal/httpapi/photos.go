package httpapi

import (
	"context"
	"errors"
	"mime/multipart"
	"net/http"

	"github.com/danswater/mygeneology_1/api/internal/apigen"
	"github.com/danswater/mygeneology_1/api/internal/record"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// PutPeopleIdPhoto stores a new photo.
func (s *Server) PutPeopleIdPhoto(ctx context.Context, req apigen.PutPeopleIdPhotoRequestObject) (apigen.PutPeopleIdPhotoResponseObject, error) { //nolint:revive // name comes from the API description.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	part, err := filePart(req.Body)
	if err != nil {
		return nil, err
	}
	defer func() { _ = part.Close() }()
	links, err := s.record.SetPhoto(ctx, v, req.Id, part)
	if err != nil {
		return nil, err
	}
	return apigen.PutPeopleIdPhoto200JSONResponse(toPhoto(links)), nil
}

// DeletePeopleIdPhoto removes the photo.
func (s *Server) DeletePeopleIdPhoto(ctx context.Context, req apigen.DeletePeopleIdPhotoRequestObject) (apigen.DeletePeopleIdPhotoResponseObject, error) { //nolint:revive // name comes from the API description.
	v, err := s.viewer(ctx)
	if err != nil {
		return nil, err
	}
	if err := s.record.RemovePhoto(ctx, v, req.Id); err != nil {
		return nil, err
	}
	return apigen.DeletePeopleIdPhoto204Response{}, nil
}

func filePart(body *multipart.Reader) (*multipart.Part, error) {
	if body == nil {
		return nil, shared.InvalidField("file", "Choose a photo.")
	}
	for {
		part, err := body.NextPart()
		if err != nil {
			var maxErr *http.MaxBytesError
			if errors.As(err, &maxErr) {
				return nil, photoRequestError(err)
			}
			return nil, shared.InvalidField("file", "Choose a photo.")
		}
		if part.FormName() == "file" {
			return part, nil
		}
		_ = part.Close()
	}
}

func photoRequestError(err error) error {
	var maxErr *http.MaxBytesError
	if errors.As(err, &maxErr) {
		_, refused := record.ReadPhoto(errReader{err})
		return refused
	}
	return shared.InvalidField("file", "Choose a photo.")
}

type errReader struct{ err error }

func (e errReader) Read([]byte) (int, error) { return 0, e.err }
