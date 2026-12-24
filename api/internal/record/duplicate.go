package record

import (
	"context"
	"net/http"
	"strings"
	"unicode"

	"github.com/google/uuid"
	"golang.org/x/text/cases"
	"golang.org/x/text/unicode/norm"

	"github.com/danswater/mygeneology_1/api/internal/record/internal/recorddb"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Match is an existing person who looks like the one being added (E01-REQ-13).
// Hidden marks a hidden person, whom the admin can restore instead.
type Match struct {
	ID        uuid.UUID
	Name      string
	BirthYear int
	Sex       string
	Hidden    bool
}

// checkDuplicates refuses a new person whose first name, last name and birth
// year match an existing person, ignoring case and accents. A person without
// a birth year is never matched. The admin repeats the request with
// acknowledgeWarnings to save anyway (AD-17). On an edit, except is the person
// being edited, who never matches themself. Hidden people match too, marked
// hidden: the one place besides the hidden list that names them (owner
// decision, 2026-12-24).
func (s *Service) checkDuplicates(ctx context.Context, in Input, except *uuid.UUID) error {
	if in.Birth == nil {
		return nil
	}
	rows, err := s.q.DuplicateCandidates(ctx, recorddb.DuplicateCandidatesParams{
		BirthYear: *shared.Columns(in.Birth).Year,
		ExceptID:  except,
	})
	if err != nil {
		return shared.DBError("select duplicate candidates", err)
	}
	var matches []Match
	for _, r := range rows {
		if SameName(r.FirstName, in.FirstName) && SameName(deref(r.LastName), in.LastName) {
			matches = append(matches, Match{
				ID: r.ID, Name: FullName(r.FirstName, deref(r.MiddleName), deref(r.LastName)), BirthYear: in.Birth.Year, Sex: r.Sex,
				Hidden: r.Hidden,
			})
		}
	}
	if len(matches) == 0 {
		return nil
	}
	details := make([]map[string]any, 0, len(matches))
	for _, m := range matches {
		match := map[string]any{"id": m.ID.String(), "name": m.Name, "birthYear": m.BirthYear, "sex": m.Sex}
		if m.Hidden {
			match["hidden"] = true
		}
		details = append(details, match)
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
