package record

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"

	"github.com/davidbyttow/govips/v2/vips"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/record/internal/recorddb"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Photo limits and sizes (E01-REQ-14, AD-18).
const (
	MaxPhotoBytes = 20 << 20
	LargeEdge     = 1200
	ThumbEdge     = 240
	jpegQuality   = 82
)

// Photo refusal reasons, sent as details.reason.
const (
	ReasonTooLarge   = "too_large"
	ReasonWrongType  = "wrong_type"
	ReasonUnreadable = "unreadable"
)

// PhotoLinks are signed links to the two stored sizes, valid 1 hour (AD-18).
type PhotoLinks struct {
	Large string
	Thumb string
}

// PhotoRef names a stored photo.
type PhotoRef struct {
	PersonID uuid.UUID
	PhotoID  uuid.UUID
}

// LargePath and ThumbPath are the object paths in the person-photos bucket.
func (r PhotoRef) LargePath() string { return fmt.Sprintf("%s/%s-large.jpg", r.PersonID, r.PhotoID) }

// ThumbPath is the 240 px object path.
func (r PhotoRef) ThumbPath() string { return fmt.Sprintf("%s/%s-thumb.jpg", r.PersonID, r.PhotoID) }

// PhotoStore keeps photo files in private storage.
type PhotoStore interface {
	Upload(ctx context.Context, path string, jpeg []byte) error
	Delete(ctx context.Context, paths []string) error
	// Sign returns a signed link for each path, in one call.
	Sign(ctx context.Context, paths []string) (map[string]string, error)
}

// Photos shrinks, cleans, stores and signs photos.
type Photos struct {
	store PhotoStore
	// slot lets one upload be processed at a time per instance (AD-18).
	slot chan struct{}
}

// NewPhotos builds the photo service.
func NewPhotos(store PhotoStore) *Photos {
	return &Photos{store: store, slot: make(chan struct{}, 1)}
}

// Links signs the links for every photo of one response in one batch call.
func (p *Photos) Links(ctx context.Context, refs []PhotoRef) (map[uuid.UUID]PhotoLinks, error) {
	if len(refs) == 0 {
		return map[uuid.UUID]PhotoLinks{}, nil
	}
	paths := make([]string, 0, len(refs)*2)
	for _, r := range refs {
		paths = append(paths, r.LargePath(), r.ThumbPath())
	}
	signed, err := p.store.Sign(ctx, paths)
	if err != nil {
		return nil, fmt.Errorf("sign photo links: %w", err)
	}
	links := make(map[uuid.UUID]PhotoLinks, len(refs))
	for _, r := range refs {
		large, okL := signed[r.LargePath()]
		thumb, okT := signed[r.ThumbPath()]
		if okL && okT {
			links[r.PhotoID] = PhotoLinks{Large: large, Thumb: thumb}
		}
	}
	return links, nil
}

// SetPhoto replaces a person's photo with the uploaded file (E01-REQ-14, AD-18).
// Only the two cleaned JPEGs are stored, never the original.
func (s *Service) SetPhoto(ctx context.Context, viewer access.Viewer, personID uuid.UUID, file io.Reader) (PhotoLinks, error) {
	if !viewer.IsAdmin() {
		return PhotoLinks{}, shared.ErrNotFound
	}
	oldPhoto, err := s.photoID(ctx, personID)
	if err != nil {
		return PhotoLinks{}, err
	}
	data, err := ReadPhoto(file)
	if err != nil {
		return PhotoLinks{}, err
	}

	select {
	case s.photos.slot <- struct{}{}:
	case <-ctx.Done():
		return PhotoLinks{}, fmt.Errorf("wait for photo slot: %w", ctx.Err())
	}
	large, thumb, err := ProcessPhoto(data)
	<-s.photos.slot
	if err != nil {
		return PhotoLinks{}, err
	}

	ref := PhotoRef{PersonID: personID, PhotoID: uuid.New()}
	if err := s.photos.store.Upload(ctx, ref.LargePath(), large); err != nil {
		return PhotoLinks{}, fmt.Errorf("upload large photo: %w", err)
	}
	if err := s.photos.store.Upload(ctx, ref.ThumbPath(), thumb); err != nil {
		return PhotoLinks{}, fmt.Errorf("upload thumb photo: %w", err)
	}
	rows, err := s.q.SetPersonPhoto(ctx, recorddb.SetPersonPhotoParams{ID: personID, PhotoID: ref.PhotoID})
	if err != nil {
		return PhotoLinks{}, shared.DBError("set photo_id", err)
	}
	if rows == 0 {
		// Hidden (or gone) while the photo was processed (AD-19).
		s.deleteFiles(ctx, ref)
		return PhotoLinks{}, shared.ErrNotFound
	}
	if oldPhoto != nil {
		s.deleteFiles(ctx, PhotoRef{PersonID: personID, PhotoID: *oldPhoto})
	}
	links, err := s.photos.Links(ctx, []PhotoRef{ref})
	if err != nil {
		return PhotoLinks{}, err
	}
	return links[ref.PhotoID], nil
}

// RemovePhoto clears a person's photo and deletes its files.
func (s *Service) RemovePhoto(ctx context.Context, viewer access.Viewer, personID uuid.UUID) error {
	if !viewer.IsAdmin() {
		return shared.ErrNotFound
	}
	oldPhoto, err := s.photoID(ctx, personID)
	if err != nil {
		return err
	}
	if oldPhoto == nil {
		return nil
	}
	rows, err := s.q.ClearPersonPhoto(ctx, personID)
	if err != nil {
		return shared.DBError("clear photo_id", err)
	}
	if rows == 0 {
		return shared.ErrNotFound // hidden since the photo id was read (AD-19)
	}
	s.deleteFiles(ctx, PhotoRef{PersonID: personID, PhotoID: *oldPhoto})
	return nil
}

func (s *Service) deleteFiles(ctx context.Context, ref PhotoRef) {
	// A failed delete leaves an unreachable file behind; the person already
	// points at the new photo, so the save still succeeds.
	_ = s.photos.store.Delete(ctx, []string{ref.LargePath(), ref.ThumbPath()})
}

func (s *Service) photoID(ctx context.Context, personID uuid.UUID) (*uuid.UUID, error) {
	id, err := s.q.PersonPhotoID(ctx, personID)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, shared.ErrNotFound
	}
	if err != nil {
		return nil, shared.DBError("select photo_id", err)
	}
	return id, nil
}

// ReadPhoto reads at most 20 MB, refusing a bigger file or one that is not a
// JPEG, PNG or HEIC by its bytes (AD-18).
func ReadPhoto(r io.Reader) ([]byte, error) {
	data, err := io.ReadAll(io.LimitReader(r, MaxPhotoBytes+1))
	if err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			return nil, photoRefused(ReasonTooLarge)
		}
		return nil, fmt.Errorf("read photo: %w", err)
	}
	if len(data) > MaxPhotoBytes {
		return nil, photoRefused(ReasonTooLarge)
	}
	if SniffPhoto(data) == "" {
		return nil, photoRefused(ReasonWrongType)
	}
	return data, nil
}

// SniffPhoto returns "jpeg", "png" or "heic" from the file's first bytes, or "".
func SniffPhoto(data []byte) string {
	switch {
	case bytes.HasPrefix(data, []byte{0xFF, 0xD8, 0xFF}):
		return "jpeg"
	case bytes.HasPrefix(data, []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'}):
		return "png"
	case len(data) >= 12 && string(data[4:8]) == "ftyp" && isHEICBrand(string(data[8:12])) && !listsAVIF(data):
		return "heic"
	}
	return ""
}

// listsAVIF reports whether the ftyp box names avif or avis among its
// compatible brands: such a file is AVIF, not HEIC, whatever its major brand.
func listsAVIF(data []byte) bool {
	size := int(data[0])<<24 | int(data[1])<<16 | int(data[2])<<8 | int(data[3])
	if size > len(data) {
		size = len(data)
	}
	for i := 16; i+4 <= size; i += 4 {
		if brand := string(data[i : i+4]); brand == "avif" || brand == "avis" {
			return true
		}
	}
	return false
}

func isHEICBrand(brand string) bool {
	switch brand {
	case "heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1":
		return true
	}
	return false
}

// ProcessPhoto decodes the photo, turns it upright, and writes a 1200 px and a
// 240 px JPEG on the long edge with no metadata (AD-18). A smaller photo is
// not enlarged.
func ProcessPhoto(data []byte) (large, thumb []byte, err error) {
	large, err = shrink(data, LargeEdge)
	if err != nil {
		return nil, nil, err
	}
	thumb, err = shrink(large, ThumbEdge)
	if err != nil {
		return nil, nil, err
	}
	return large, thumb, nil
}

func shrink(data []byte, edge int) ([]byte, error) {
	// Thumbnail applies the camera's rotation before resizing.
	img, err := vips.NewThumbnailWithSizeFromBuffer(data, edge, edge, vips.InterestingNone, vips.SizeDown)
	if err != nil {
		return nil, photoRefused(ReasonUnreadable)
	}
	defer img.Close()
	if err := img.RemoveMetadata(); err != nil {
		return nil, fmt.Errorf("remove photo metadata: %w", err)
	}
	params := vips.NewJpegExportParams()
	params.Quality = jpegQuality
	params.StripMetadata = true
	params.Keep = vips.ForeignKeepNone
	params.Interlace = true
	out, _, err := img.ExportJpeg(params)
	if err != nil {
		return nil, fmt.Errorf("export photo: %w", err)
	}
	return out, nil
}

func photoRefused(reason string) error {
	messages := map[string]string{
		ReasonTooLarge:   "This photo is over 20 MB. Choose a smaller one.",
		ReasonWrongType:  "This file isn't a JPEG, PNG or HEIC photo.",
		ReasonUnreadable: "This photo can't be opened. Try another one.",
	}
	return &shared.Error{
		Status:  http.StatusUnprocessableEntity,
		Code:    shared.CodePhotoRefused,
		Message: messages[reason],
		Details: map[string]any{"reason": reason},
	}
}
