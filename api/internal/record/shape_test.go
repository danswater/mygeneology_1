package record

import (
	"reflect"
	"testing"

	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

func TestShapeFor(t *testing.T) {
	peterID, otherID := uuid.New(), uuid.New()
	admin := access.Viewer{Role: access.RoleAdmin}
	peter := access.Viewer{Role: access.RoleRelative, PersonID: &peterID}
	fullBirth := &shared.PartialDate{Year: 1941, Month: 6, Day: 14, About: true}
	fullDeath := &shared.PartialDate{Year: 1990, Month: 1, Day: 20}
	address := Address{Line: "7 Gallares St", City: "Tagbilaran", Country: "Philippines"}
	living := Person{ID: otherID, FirstName: "Remedios", Birth: fullBirth, LivingStatus: StatusLiving, EffectiveLiving: true, Address: address}
	deceased := Person{ID: otherID, FirstName: "Ando", Birth: fullBirth, Death: fullDeath, LivingStatus: StatusDeceased, Address: address}
	self := Person{ID: peterID, FirstName: "Peter", Birth: fullBirth, LivingStatus: StatusLiving, EffectiveLiving: true, Address: address}
	city := Address{City: "Tagbilaran", Country: "Philippines"}

	tests := []struct {
		name   string
		viewer access.Viewer
		in     Person
		want   Person
	}{
		{name: "E01-REQ-30 admin sees every field", viewer: admin, in: living, want: living},
		{
			name: "E01-REQ-28 own record in full, without the stored status", viewer: peter, in: self,
			want: Person{ID: peterID, FirstName: "Peter", Birth: fullBirth, EffectiveLiving: true, Address: address, IsViewer: true},
		},
		{
			name: "INV-1, INV-7 living person: birth year and about only, city and country only", viewer: peter, in: living,
			want: Person{ID: otherID, FirstName: "Remedios", Birth: &shared.PartialDate{Year: 1941, About: true}, EffectiveLiving: true, Address: city},
		},
		{
			name: "E01-REQ-29, INV-7 deceased person: dates whole, city and country only", viewer: peter, in: deceased,
			want: Person{ID: otherID, FirstName: "Ando", Birth: fullBirth, Death: fullDeath, Address: city},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := shapeFor(tt.viewer, tt.in); !reflect.DeepEqual(got, tt.want) {
				t.Fatalf("shapeFor =\n%+v\nwant\n%+v", got, tt.want)
			}
		})
	}
	if fullBirth.Month != 6 || fullBirth.Day != 14 {
		t.Fatal("shapeFor changed the stored birth date")
	}
}

// INV-1: two living kin born in the same year come out in name order for a
// relative, so the order gives away no month or day; the admin sees them
// oldest first.
func TestShapeForFamilyOrder(t *testing.T) {
	peterID := uuid.New()
	admin := access.Viewer{Role: access.RoleAdmin}
	peter := access.Viewer{Role: access.RoleRelative, PersonID: &peterID}
	younger := Kin{ID: uuid.New(), DisplayName: "Alma", Relation: RelationSibling, Birth: &shared.PartialDate{Year: 2000, Month: 11, Day: 2}}
	older := Kin{ID: uuid.New(), DisplayName: "Bea", Relation: RelationSibling, Birth: &shared.PartialDate{Year: 2000, Month: 1, Day: 9}}
	family := []Kin{older, younger}
	in := Person{ID: uuid.New(), FirstName: "Rina", EffectiveLiving: true, Family: family}
	self := Person{ID: peterID, FirstName: "Peter", EffectiveLiving: true, Family: family}

	tests := []struct {
		name   string
		viewer access.Viewer
		in     Person
		want   []string
	}{
		{name: "admin sees oldest first", viewer: admin, in: in, want: []string{"Bea", "Alma"}},
		{name: "relative on another person sees year, then name", viewer: peter, in: in, want: []string{"Alma", "Bea"}},
		{name: "relative on himself sees year, then name", viewer: peter, in: self, want: []string{"Alma", "Bea"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := shapeFor(tt.viewer, tt.in).Family
			names := make([]string, 0, len(got))
			for _, k := range got {
				names = append(names, k.DisplayName)
			}
			if !reflect.DeepEqual(names, tt.want) {
				t.Fatalf("family order = %v, want %v", names, tt.want)
			}
		})
	}
	if older.Birth.Month != 1 || family[0].ID != older.ID {
		t.Fatal("shapeFor changed the stored family")
	}
}
