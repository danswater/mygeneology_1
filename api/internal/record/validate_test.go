package record

import (
	"testing"
	"time"

	"github.com/danswater/mygeneology_1/api/internal/shared"
)

var testNow = time.Date(2026, 12, 21, 0, 0, 0, 0, time.UTC)

func TestNormalize(t *testing.T) {
	tests := []struct {
		name       string
		in         Input
		wantCode   string
		wantField  string
		wantSex    string
		wantStatus string
	}{
		{name: "sex left empty is unknown", in: Input{FirstName: "Remedios"}, wantSex: SexUnknown, wantStatus: StatusUnknown},
		{name: "empty first name", in: Input{FirstName: "  "}, wantCode: shared.CodeInvalidField, wantField: "firstName"},
		{name: "unknown sex value", in: Input{FirstName: "Ana", Sex: "other"}, wantCode: shared.CodeInvalidField, wantField: "sex"},
		{
			name:       "death date sets deceased",
			in:         Input{FirstName: "Fernando", LivingStatus: StatusLiving, Death: &shared.PartialDate{Year: 2020}},
			wantSex:    SexUnknown,
			wantStatus: StatusDeceased,
		},
		{
			name:     "death before birth",
			in:       Input{FirstName: "Tomas", Birth: &shared.PartialDate{Year: 1950}, Death: &shared.PartialDate{Year: 1940}},
			wantCode: shared.CodeDeathBeforeBirth,
		},
		{
			name:     "about does not exempt death before birth",
			in:       Input{FirstName: "Tomas", Birth: &shared.PartialDate{Year: 1950, About: true}, Death: &shared.PartialDate{Year: 1940, About: true}},
			wantCode: shared.CodeDeathBeforeBirth,
		},
		{
			name:       "birth 1941 and death March 1941 pass",
			in:         Input{FirstName: "Pacita", Birth: &shared.PartialDate{Year: 1941}, Death: &shared.PartialDate{Year: 1941, Month: 3}},
			wantSex:    SexUnknown,
			wantStatus: StatusDeceased,
		},
		{
			name:      "day without month",
			in:        Input{FirstName: "Pacita", Birth: &shared.PartialDate{Year: 1941, Day: 12}},
			wantCode:  shared.CodeInvalidField,
			wantField: "birth.month",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := normalize(tt.in, testNow)
			if tt.wantCode != "" {
				apiErr, ok := shared.AsError(err)
				if !ok || apiErr.Code != tt.wantCode {
					t.Fatalf("normalize() error = %v, want %s", err, tt.wantCode)
				}
				if tt.wantField != "" && apiErr.Details["field"] != tt.wantField {
					t.Fatalf("details.field = %v, want %s", apiErr.Details["field"], tt.wantField)
				}
				return
			}
			if err != nil {
				t.Fatalf("normalize() error = %v", err)
			}
			if got.Sex != tt.wantSex || got.LivingStatus != tt.wantStatus {
				t.Fatalf("sex, status = %s, %s; want %s, %s", got.Sex, got.LivingStatus, tt.wantSex, tt.wantStatus)
			}
		})
	}
}

func TestEffectiveLiving(t *testing.T) {
	tests := []struct {
		name   string
		status string
		birth  *shared.PartialDate
		want   bool
	}{
		{name: "living", status: StatusLiving, want: true},
		{name: "deceased", status: StatusDeceased, birth: &shared.PartialDate{Year: 1990}, want: false},
		{name: "unknown without birth year", status: StatusUnknown, want: true},
		{name: "unknown, born 110 years ago", status: StatusUnknown, birth: &shared.PartialDate{Year: 1916}, want: true},
		{name: "unknown, born 111 years ago", status: StatusUnknown, birth: &shared.PartialDate{Year: 1915}, want: false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := EffectiveLiving(tt.status, tt.birth, testNow); got != tt.want {
				t.Fatalf("EffectiveLiving() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestSameName(t *testing.T) {
	tests := []struct {
		name string
		a, b string
		want bool
	}{
		{name: "same", a: "Richard", b: "Richard", want: true},
		{name: "case", a: "richard", b: "RICHARD", want: true},
		{name: "accents", a: "Peña", b: "Pena", want: true},
		{name: "outer and inner spaces", a: " Maria  Luisa ", b: "maria luisa", want: true},
		{name: "different", a: "Richard", b: "Ricardo", want: false},
		{name: "both empty", a: "", b: "", want: true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := SameName(tt.a, tt.b); got != tt.want {
				t.Fatalf("SameName(%q, %q) = %v, want %v", tt.a, tt.b, got, tt.want)
			}
		})
	}
}
