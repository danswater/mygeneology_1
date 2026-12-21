package shared

import (
	"fmt"
	"time"
)

// PartialDate is a date that may be only partly known (AD-5): a year, a year
// and month, or a full date, each optionally marked "about". Month and Day are
// 0 when unknown. It is never stored as a false 1 January.
type PartialDate struct {
	Year  int
	Month int
	Day   int
	About bool
}

// Validate checks the date's parts. field is the JSON name used in the error,
// such as "birth".
func (d PartialDate) Validate(field string, now time.Time) error {
	switch {
	case d.Year < 1 || d.Year > now.Year():
		return InvalidField(field+".year", "Enter a year that has already come.")
	case d.Month < 0 || d.Month > 12:
		return InvalidField(field+".month", "Choose a month from the list.")
	case d.Day < 0 || d.Day > 31:
		return InvalidField(field+".day", "Enter a day from 1 to 31.")
	case d.Day > 0 && d.Month == 0:
		return InvalidField(field+".month", "Choose the month, or leave the day empty.")
	case d.Day > 0 && d.Day > daysIn(d.Year, d.Month):
		return InvalidField(field+".day", fmt.Sprintf("That month has %d days.", daysIn(d.Year, d.Month)))
	}
	return nil
}

// Compare compares two partial dates by the parts both have: the years, then
// the months if both have one, then the days if both have one. "About" does not
// change the comparison. It returns -1, 0 or 1.
func Compare(a, b PartialDate) int {
	if c := compareInt(a.Year, b.Year); c != 0 {
		return c
	}
	if a.Month == 0 || b.Month == 0 {
		return 0
	}
	if c := compareInt(a.Month, b.Month); c != 0 {
		return c
	}
	if a.Day == 0 || b.Day == 0 {
		return 0
	}
	return compareInt(a.Day, b.Day)
}

// DateColumns is a partial date as nullable database columns.
type DateColumns struct {
	Year  *int32
	Month *int16
	Day   *int16
	About bool
}

// Columns converts a partial date, or nil, to database columns.
func Columns(d *PartialDate) DateColumns {
	if d == nil {
		return DateColumns{}
	}
	c := DateColumns{About: d.About}
	year := int32(d.Year) //nolint:gosec // Validate keeps the year within range.
	c.Year = &year
	if d.Month > 0 {
		month := int16(d.Month) //nolint:gosec // 1 to 12.
		c.Month = &month
	}
	if d.Day > 0 {
		day := int16(d.Day) //nolint:gosec // 1 to 31.
		c.Day = &day
	}
	return c
}

// Date converts database columns back to a partial date, or nil when no year is stored.
func (c DateColumns) Date() *PartialDate {
	if c.Year == nil {
		return nil
	}
	d := &PartialDate{Year: int(*c.Year), About: c.About}
	if c.Month != nil {
		d.Month = int(*c.Month)
	}
	if c.Day != nil {
		d.Day = int(*c.Day)
	}
	return d
}

func daysIn(year, month int) int {
	return time.Date(year, time.Month(month)+1, 0, 0, 0, 0, 0, time.UTC).Day()
}

func compareInt(a, b int) int {
	switch {
	case a < b:
		return -1
	case a > b:
		return 1
	}
	return 0
}
