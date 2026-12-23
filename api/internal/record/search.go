package record

import (
	"context"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/record/internal/recorddb"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Name lookup limits for the family picker.
const (
	minSearchLetters = 2
	maxSearchResults = 20
)

// SearchResult is one person found by name.
type SearchResult struct {
	ID        uuid.UUID
	Name      string
	FirstName string
	LastName  string
	Nickname  string
	BirthYear *int
	Photo     *PhotoLinks
}

// Search finds up to 20 people whose first, middle, last or nickname holds
// name, ignoring case. Fewer than two letters finds nobody. In S2 only the
// admin searches, for the family picker; S4 adds the Search tab and
// accent-insensitive matching (E01-REQ-40 to E01-REQ-42).
func (s *Service) Search(ctx context.Context, viewer access.Viewer, name string) ([]SearchResult, error) {
	if !viewer.IsAdmin() {
		return nil, shared.ErrNotFound
	}
	name = strings.TrimSpace(name)
	if utf8.RuneCountInString(name) < minSearchLetters {
		return []SearchResult{}, nil
	}
	pattern := "%" + escapeLike(name) + "%"
	rows, err := s.q.SearchPeople(ctx, recorddb.SearchPeopleParams{Pattern: pattern, MaxResults: maxSearchResults})
	if err != nil {
		return nil, shared.DBError("search people", err)
	}
	results := make([]SearchResult, 0, len(rows))
	photos := map[uuid.UUID]uuid.UUID{}
	var refs []PhotoRef
	for _, row := range rows {
		r := SearchResult{
			ID:        row.ID,
			Name:      FullName(row.FirstName, deref(row.MiddleName), deref(row.LastName)),
			FirstName: row.FirstName,
			LastName:  deref(row.LastName),
			Nickname:  deref(row.Nickname),
		}
		if row.BirthYear != nil {
			year := int(*row.BirthYear)
			r.BirthYear = &year
		}
		if row.PhotoID != nil {
			photos[r.ID] = *row.PhotoID
			refs = append(refs, PhotoRef{PersonID: r.ID, PhotoID: *row.PhotoID})
		}
		results = append(results, r)
	}
	links, err := s.photos.Links(ctx, refs)
	if err != nil {
		return nil, err
	}
	for i := range results {
		if photoID, ok := photos[results[i].ID]; ok {
			if l, ok := links[photoID]; ok {
				results[i].Photo = &l
			}
		}
	}
	return results, nil
}

// escapeLike makes % and _ in a name match themselves in an ilike pattern.
func escapeLike(s string) string {
	return strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(s)
}
