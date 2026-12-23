package record_test

import (
	"fmt"
	"math/rand/v2"
	"testing"

	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/record"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

func TestSiblingKinds(t *testing.T) {
	var (
		peter, mia, leo, zoe, ben = uuid.New(), uuid.New(), uuid.New(), uuid.New(), uuid.New()
		richard, ana, grace       = uuid.New(), uuid.New(), uuid.New()
		medy, ando, pacing        = uuid.New(), uuid.New(), uuid.New()
		ramon, liza, carlo        = uuid.New(), uuid.New(), uuid.New()
	)
	edges := []record.ParentEdge{
		{Child: peter, Parent: richard, Kind: record.KindBiological},
		{Child: peter, Parent: ana, Kind: record.KindBiological},
		{Child: mia, Parent: richard, Kind: record.KindBiological},
		{Child: mia, Parent: grace, Kind: record.KindBiological},
		{Child: leo, Parent: ana, Kind: record.KindBiological},
		{Child: zoe, Parent: grace, Kind: record.KindBiological},
		{Child: zoe, Parent: richard, Kind: record.KindStep},
		{Child: medy, Parent: ando, Kind: record.KindBiological},
		{Child: medy, Parent: pacing, Kind: record.KindBiological},
		{Child: ben, Parent: ando, Kind: record.KindBiological},
		{Child: ben, Parent: pacing, Kind: record.KindBiological},
		{Child: liza, Parent: ramon, Kind: record.KindAdoptive},
		{Child: carlo, Parent: ramon, Kind: record.KindBiological},
	}
	tests := []struct {
		name string
		self uuid.UUID
		want map[uuid.UUID]string
	}{
		{name: "half through one parent, step through a step link", self: peter, want: map[uuid.UUID]string{mia: record.SiblingHalf, leo: record.SiblingHalf, zoe: record.KindStep}},
		{name: "same two biological parents are full", self: medy, want: map[uuid.UUID]string{ben: record.SiblingFull}},
		{name: "adoptive counts as non-step", self: liza, want: map[uuid.UUID]string{carlo: record.SiblingFull}},
		{name: "a step link on my side makes step", self: zoe, want: map[uuid.UUID]string{mia: record.SiblingHalf, peter: record.KindStep}},
		{name: "no parents, no siblings", self: richard, want: map[uuid.UUID]string{}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := record.SiblingKinds(tt.self, edges)
			if len(got) != len(tt.want) {
				t.Fatalf("got %d siblings %v, want %v", len(got), got, tt.want)
			}
			for id, kind := range tt.want {
				if got[id] != kind {
					t.Errorf("sibling %s = %q, want %q", id, got[id], kind)
				}
			}
		})
	}
}

func TestYoungParent(t *testing.T) {
	date := func(y, m, d int) *shared.PartialDate { return &shared.PartialDate{Year: y, Month: m, Day: d} }
	tests := []struct {
		name          string
		parent, child *shared.PartialDate
		wantYoung     bool
		wantAge       int
	}{
		{name: "born 1990, child 2000", parent: date(1990, 0, 0), child: date(2000, 0, 0), wantYoung: true, wantAge: 10},
		{name: "exactly 12 by year", parent: date(1990, 0, 0), child: date(2002, 0, 0)},
		{name: "12 by year, birthday not yet come", parent: date(1990, 6, 0), child: date(2002, 3, 0), wantYoung: true, wantAge: 11},
		{name: "12 by year, month unknown on one side", parent: date(1990, 6, 0), child: date(2002, 0, 0)},
		{name: "12 on the day", parent: date(1990, 6, 15), child: date(2002, 6, 15)},
		{name: "a day short of 12", parent: date(1990, 6, 15), child: date(2002, 6, 14), wantYoung: true, wantAge: 11},
		{name: "old enough", parent: date(1940, 0, 0), child: date(1969, 0, 0)},
		{name: "parent birth unknown", parent: nil, child: date(2000, 0, 0)},
		{name: "child birth unknown", parent: date(1990, 0, 0), child: nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			age, young := record.YoungParent(tt.parent, tt.child)
			if young != tt.wantYoung || (young && age != tt.wantAge) {
				t.Fatalf("YoungParent = %d, %v; want %d, %v", age, young, tt.wantAge, tt.wantYoung)
			}
		})
	}
}

func TestSortFamily(t *testing.T) {
	year := func(y int) *shared.PartialDate { return &shared.PartialDate{Year: y} }
	kin := []record.Kin{
		{DisplayName: "Nobody-year", Relation: record.RelationChild},
		{DisplayName: "Mia", Relation: record.RelationChild, Birth: year(2003)},
		{DisplayName: "Peter", Relation: record.RelationChild, Birth: year(1998)},
		{DisplayName: "Grace", Relation: record.RelationSpouse, Birth: year(1975)},
		{DisplayName: "Ana", Relation: record.RelationSpouse, Birth: year(1970)},
		{DisplayName: "Zoe", Relation: record.RelationSibling},
		{DisplayName: "ben", Relation: record.RelationSibling},
		{DisplayName: "March", Relation: record.RelationParent, Birth: &shared.PartialDate{Year: 1940, Month: 3}},
		{DisplayName: "Jan", Relation: record.RelationParent, Birth: &shared.PartialDate{Year: 1940, Month: 1}},
		{DisplayName: "Abe", Relation: record.RelationParent, Birth: year(1940)},
	}
	record.SortFamily(kin)
	want := []string{"Abe", "Jan", "March", "Ana", "Grace", "ben", "Zoe", "Peter", "Mia", "Nobody-year"}
	for i, k := range kin {
		if k.DisplayName != want[i] {
			got := make([]string, len(kin))
			for j, kk := range kin {
				got[j] = kk.DisplayName
			}
			t.Fatalf("order = %v, want %v", got, want)
		}
	}
}

func TestSortFamilyIsTheSameForShuffledInputs(t *testing.T) {
	kin := []record.Kin{
		{ID: uuid.New(), DisplayName: "Bob", Relation: record.RelationChild, Birth: &shared.PartialDate{Year: 1940}},
		{ID: uuid.New(), DisplayName: "Ann", Relation: record.RelationChild, Birth: &shared.PartialDate{Year: 1940, Month: 3}},
		{ID: uuid.New(), DisplayName: "Cid", Relation: record.RelationChild, Birth: &shared.PartialDate{Year: 1940, Month: 1}},
	}
	names := func(k []record.Kin) string {
		out := make([]string, len(k))
		for i, kk := range k {
			out[i] = kk.DisplayName
		}
		return fmt.Sprint(out)
	}
	first := append([]record.Kin(nil), kin...)
	record.SortFamily(first)
	want := names(first)
	for i := range 50 {
		shuffled := append([]record.Kin(nil), kin...)
		rand.Shuffle(len(shuffled), func(a, b int) { shuffled[a], shuffled[b] = shuffled[b], shuffled[a] })
		record.SortFamily(shuffled)
		if got := names(shuffled); got != want {
			t.Fatalf("shuffle %d: order = %s, want %s", i, got, want)
		}
	}
}
