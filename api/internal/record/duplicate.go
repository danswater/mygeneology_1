package record

import (
	"context"
	"net/http"
	"strings"
	"unicode"

	"github.com/google/uuid"
	"golang.org/x/text/cases"
	"golang.org/x/text/unicode/norm"

	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Match is an existing person who looks like the one being added (E01-REQ-13).
type Match struct {
	ID        uuid.UUID
	Name      string
	BirthYear int
	Sex       string
}

// checkDuplicates refuses a new person whose first name, last name and birth
// year match an existing person, ignoring case and accents. A person without
// a birth year is never matched. The admin repeats the request with
// acknowledgeWarnings to save anyway (AD-17). On an edit, except is the person
// being edited, who never matches themself.
func (s *Service) checkDuplicates(ctx context.Context, in Input, except *uuid.UUID) error {
	if in.Birth == nil {
		return nil
	}
	rows, err := s.pool.Query(ctx, `
		select id, first_name, middle_name, last_name, sex from person
		where birth_year = $1 and ($2::uuid is null or id <> $2) order by created_at`, in.Birth.Year, except)
	if err != nil {
		return shared.DBError("select duplicate candidates", err)
	}
	defer rows.Close()
	var matches []Match
	for rows.Next() {
		var (
			id           uuid.UUID
			first, sex   string
			middle, last *string
		)
		if err := rows.Scan(&id, &first, &middle, &last, &sex); err != nil {
			return shared.DBError("scan duplicate candidate", err)
		}
		if SameName(first, in.FirstName) && SameName(deref(last), in.LastName) {
			matches = append(matches, Match{
				ID: id, Name: FullName(first, deref(middle), deref(last)), BirthYear: in.Birth.Year, Sex: sex,
			})
		}
	}
	if err := rows.Err(); err != nil {
		return shared.DBError("read duplicate candidates", err)
	}
	if len(matches) == 0 {
		return nil
	}
	details := make([]map[string]any, 0, len(matches))
	for _, m := range matches {
		details = append(details, map[string]any{
			"id": m.ID.String(), "name": m.Name, "birthYear": m.BirthYear, "sex": m.Sex,
		})
	}
	return &shared.Error{
		Status:  http.StatusConflict,
		Code:    shared.CodePossibleDuplicate,
		Message: "This person may already be in the family record.",
		Details: map[string]any{"matches": details},
	}
}

// SameName compares two names ignoring case, accents and outer spaces, so
// "Peña" matches "pena".
func SameName(a, b string) bool {
	return foldName(a) == foldName(b)
}

func foldName(s string) string {
	decomposed := norm.NFD.String(strings.TrimSpace(s))
	var b strings.Builder
	b.Grow(len(decomposed))
	for _, r := range decomposed {
		if unicode.Is(unicode.Mn, r) {
			continue
		}
		b.WriteRune(r)
	}
	return cases.Fold().String(strings.Join(strings.Fields(b.String()), " "))
}

// FullName joins first, middle and last names.
func FullName(first, middle, last string) string {
	parts := make([]string, 0, 3)
	for _, p := range []string{first, middle, last} {
		if p != "" {
			parts = append(parts, p)
		}
	}
	return strings.Join(parts, " ")
}
