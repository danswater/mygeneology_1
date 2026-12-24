package analytics

import (
	"testing"
	"time"
)

func TestPercentile75(t *testing.T) {
	tests := []struct {
		name      string
		durations []int32
		want      int
		wantOK    bool
	}{
		{name: "none", durations: nil, wantOK: false},
		{name: "one", durations: []int32{1800}, want: 1800, wantOK: true},
		// Story 1.5: 1000, 2000, 3000 and 4000 ms read 3.0 s.
		{name: "four, unsorted", durations: []int32{4000, 1000, 3000, 2000}, want: 3000, wantOK: true},
		{name: "two", durations: []int32{900, 2500}, want: 2500, wantOK: true},
		{name: "three", durations: []int32{100, 200, 300}, want: 300, wantOK: true},
		{name: "five", durations: []int32{5, 1, 4, 2, 3}, want: 4, wantOK: true},
		{name: "eight", durations: []int32{8, 7, 6, 5, 4, 3, 2, 1}, want: 6, wantOK: true},
		{name: "ties", durations: []int32{2000, 2000, 2000, 9000}, want: 2000, wantOK: true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, ok := percentile75(tt.durations)
			if got != tt.want || ok != tt.wantOK {
				t.Fatalf("percentile75(%v) = %d, %v; want %d, %v", tt.durations, got, ok, tt.want, tt.wantOK)
			}
		})
	}
}

func TestPercentile75KeepsTheInput(t *testing.T) {
	durations := []int32{3, 1, 2}
	percentile75(durations)
	if durations[0] != 3 || durations[1] != 1 || durations[2] != 2 {
		t.Fatalf("durations = %v, want the caller's order kept", durations)
	}
}

func TestMonthOf(t *testing.T) {
	tests := []struct {
		name      string
		now       time.Time
		wantStart string
		wantEnd   string
	}{
		{
			name:      "16:30 UTC on 30 November is 1 December in Manila",
			now:       time.Date(2026, 11, 30, 16, 30, 0, 0, time.UTC),
			wantStart: "2026-11-30T16:00:00Z", wantEnd: "2026-12-31T16:00:00Z",
		},
		{
			name:      "15:30 UTC on 30 November is still November in Manila",
			now:       time.Date(2026, 11, 30, 15, 30, 0, 0, time.UTC),
			wantStart: "2026-10-31T16:00:00Z", wantEnd: "2026-11-30T16:00:00Z",
		},
		{
			name:      "December runs into the new year",
			now:       time.Date(2026, 12, 24, 3, 0, 0, 0, time.UTC),
			wantStart: "2026-11-30T16:00:00Z", wantEnd: "2026-12-31T16:00:00Z",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			start, end := monthOf(tt.now)
			if got := start.UTC().Format(time.RFC3339); got != tt.wantStart {
				t.Fatalf("start = %s, want %s", got, tt.wantStart)
			}
			if got := end.UTC().Format(time.RFC3339); got != tt.wantEnd {
				t.Fatalf("end = %s, want %s", got, tt.wantEnd)
			}
		})
	}
}
