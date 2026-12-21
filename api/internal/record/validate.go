package record

import (
	"net/http"
	"strings"
	"time"

	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// normalize trims the input, fills defaults and applies the save rules:
// a first name is needed, dates must be valid partial dates (E01-REQ-10),
// a death date sets deceased (E01-REQ-11), and death cannot come before
// birth (E01-REQ-12).
func normalize(in Input, now time.Time) (Input, error) {
	in.FirstName = strings.TrimSpace(in.FirstName)
	in.MiddleName = strings.TrimSpace(in.MiddleName)
	in.LastName = strings.TrimSpace(in.LastName)
	in.Nickname = strings.TrimSpace(in.Nickname)
	in.Address = Address{
		Line:    strings.TrimSpace(in.Address.Line),
		City:    strings.TrimSpace(in.Address.City),
		Country: strings.TrimSpace(in.Address.Country),
	}
	if in.FirstName == "" {
		return in, shared.InvalidField("firstName", "Enter a first name.")
	}
	switch in.Sex {
	case "":
		in.Sex = SexUnknown
	case SexMale, SexFemale, SexUnknown:
	default:
		return in, shared.InvalidField("sex", "Choose male, female or unknown.")
	}
	switch in.LivingStatus {
	case "":
		in.LivingStatus = StatusUnknown
	case StatusLiving, StatusDeceased, StatusUnknown:
	default:
		return in, shared.InvalidField("livingStatus", "Choose living, deceased or not sure.")
	}
	if in.Birth != nil {
		if err := in.Birth.Validate("birth", now); err != nil {
			return in, err
		}
	}
	if in.Death != nil {
		if err := in.Death.Validate("death", now); err != nil {
			return in, err
		}
		in.LivingStatus = StatusDeceased
	}
	if in.Birth != nil && in.Death != nil && shared.Compare(*in.Death, *in.Birth) < 0 {
		return in, &shared.Error{
			Status:  http.StatusUnprocessableEntity,
			Code:    shared.CodeDeathBeforeBirth,
			Message: "The death date is before the birth date. Check both dates.",
			Details: map[string]any{"fields": []string{"birth", "death"}},
		}
	}
	return in, nil
}
