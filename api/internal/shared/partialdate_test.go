package shared

import (
	"testing"
	"time"
)

var now = time.Date(2026, 12, 21, 0, 0, 0, 0, time.UTC)

func TestPartialDateValidate(t *testing.T) {
	tests := []struct {
		name      string
		date      PartialDate
		wantField string
	}{
		{name: "year only, about", date: PartialDate{Year: 1941, About: true}},
		{name: "year and month", date: PartialDate{Year: 1941, Month: 3}},
		{name: "full date", date: PartialDate{Year: 1941, Month: 3, Day: 12}},
		{name: "29 February in a leap year", date: PartialDate{Year: 1940, Month: 2, Day: 29}},
		{name: "day without month", date: PartialDate{Year: 1941, Day: 12}, wantField: "birth.month"},
		{name: "month 13", date: PartialDate{Year: 1941, Month: 13}, wantField: "birth.month"},
		{name: "31 April", date: PartialDate{Year: 1941, Month: 4, Day: 31}, wantField: "birth.day"},
		{name: "29 February in a common year", date: PartialDate{Year: 1941, Month: 2, Day: 29}, wantField: "birth.day"},
		{name: "future year", date: PartialDate{Year: 2027}, wantField: "birth.year"},
		{name: "year zero", date: PartialDate{Year: 0}, wantField: "birth.year"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := tt.date.Validate("birth", now)
			if tt.wantField == "" {
				if err != nil {
					t.Fatalf("Validate() = %v, want nil", err)
				}
				return
			}
			apiErr, ok := AsError(err)
			if !ok || apiErr.Code != CodeInvalidField || apiErr.Status != 422 {
				t.Fatalf("Validate() = %v, want 422 invalid_field", err)
			}
			if got := apiErr.Details["field"]; got != tt.wantField {
				t.Fatalf("details.field = %v, want %s", got, tt.wantField)
			}
		})
	}
}

func TestCompare(t *testing.T) {
	tests := []struct {
		name string
		a, b PartialDate
		want int
	}{
		{name: "earlier year", a: PartialDate{Year: 1940}, b: PartialDate{Year: 1950}, want: -1},
		{name: "later year", a: PartialDate{Year: 1950}, b: PartialDate{Year: 1940}, want: 1},
		{name: "same year, one has a month", a: PartialDate{Year: 1941, Month: 3}, b: PartialDate{Year: 1941}, want: 0},
		{name: "same year, earlier month", a: PartialDate{Year: 1941, Month: 2}, b: PartialDate{Year: 1941, Month: 3}, want: -1},
		{name: "same month, one has a day", a: PartialDate{Year: 1941, Month: 3}, b: PartialDate{Year: 1941, Month: 3, Day: 12}, want: 0},
		{name: "same month, earlier day", a: PartialDate{Year: 1941, Month: 3, Day: 11}, b: PartialDate{Year: 1941, Month: 3, Day: 12}, want: -1},
		{name: "about does not exempt", a: PartialDate{Year: 1940, About: true}, b: PartialDate{Year: 1950, About: true}, want: -1},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := Compare(tt.a, tt.b); got != tt.want {
				t.Fatalf("Compare() = %d, want %d", got, tt.want)
			}
		})
	}
}

func TestColumnsRoundTrip(t *testing.T) {
	tests := []struct {
		name string
		date *PartialDate
	}{
		{name: "none", date: nil},
		{name: "about a year", date: &PartialDate{Year: 1941, About: true}},
		{name: "year and month", date: &PartialDate{Year: 1941, Month: 3}},
		{name: "full date", date: &PartialDate{Year: 1941, Month: 3, Day: 12}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			cols := Columns(tt.date)
			if tt.date != nil && tt.date.Month == 0 && cols.Month != nil {
				t.Fatal("a year-only date stored a month: it would read as a false 1 January")
			}
			got := cols.Date()
			if (got == nil) != (tt.date == nil) || (got != nil && *got != *tt.date) {
				t.Fatalf("round trip = %+v, want %+v", got, tt.date)
			}
		})
	}
}
