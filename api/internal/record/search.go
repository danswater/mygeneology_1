package record

import (
	"context"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/access"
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
	rows, err := s.pool.Query(ctx, `
		select id, first_name, middle_name, last_name, nickname, birth_year, photo_id from person
		where first_name ilike $1 or middle_name ilike $1 or last_name ilike $1 or nickname ilike $1
		order by lower(first_name), lower(coalesce(last_name, '')), id
		limit $2`, pattern, maxSearchResults)
	if err != nil {
		return nil, shared.DBError("search people", err)
	}
	defer rows.Close()
	results := []SearchResult{}
	photos := map[uuid.UUID]uuid.UUID{}
	var refs []PhotoRef
	for rows.Next() {
		var (
			r                      SearchResult
			first                  string
			middle, last, nickname *string
			birthYear              *int32
			photoID                *uuid.UUID
		)
		if err := rows.Scan(&r.ID, &first, &middle, &last, &nickname, &birthYear, &photoID); err != nil {
			return nil, shared.DBError("scan search result", err)
		}
		r.Name = FullName(first, deref(middle), deref(last))
		r.FirstName, r.LastName = first, deref(last)
		r.Nickname = deref(nickname)
		if birthYear != nil {
			year := int(*birthYear)
			r.BirthYear = &year
		}
		if photoID != nil {
			photos[r.ID] = *photoID
			refs = append(refs, PhotoRef{PersonID: r.ID, PhotoID: *photoID})
		}
		results = append(results, r)
	}
	if err := rows.Err(); err != nil {
		return nil, shared.DBError("read search results", err)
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
