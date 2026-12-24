// Package record owns people, relationships and photos (AD-2). Every read and
// write takes the viewer; other packages call record, never its tables.
package record

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/record/internal/recorddb"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Sex values (E01-REQ-43).
const (
	SexMale    = "male"
	SexFemale  = "female"
	SexUnknown = "unknown"
)

// Living status values.
const (
	StatusLiving   = "living"
	StatusDeceased = "deceased"
	StatusUnknown  = "unknown"
)

// Address is where a person lives or lived.
type Address struct {
	Line    string
	City    string
	Country string
}

// Input is what the admin enters for a person (E01-REQ-09). Empty strings and
// nil dates mean "not known".
type Input struct {
	FirstName           string
	MiddleName          string
	LastName            string
	Nickname            string
	Sex                 string
	Birth               *shared.PartialDate
	Death               *shared.PartialDate
	LivingStatus        string
	Address             Address
	AcknowledgeWarnings bool
}

// Person is a person shaped for the viewer (AD-3): a field the viewer may not
// see is empty, and the API leaves it out. LivingStatus is empty for every
// relative; IsViewer marks a relative's own record.
type Person struct {
	ID              uuid.UUID
	FirstName       string
	MiddleName      string
	LastName        string
	Nickname        string
	Sex             string
	Birth           *shared.PartialDate
	Death           *shared.PartialDate
	LivingStatus    string
	EffectiveLiving bool
	Address         Address
	Photo           *PhotoLinks
	IsViewer        bool
	// Family is the person's close family, sorted for the Family card (E01-REQ-20).
	Family []Kin
}

// Service reads and writes people.
type Service struct {
	pool   *pgxpool.Pool
	q      *recorddb.Queries
	photos *Photos
	access AccessEnder
	now    func() time.Time
}

// NewService builds the record service. accessEnder ends a hidden relative's access.
func NewService(pool *pgxpool.Pool, photos *Photos, accessEnder AccessEnder) *Service {
	return &Service{pool: pool, q: recorddb.New(pool), photos: photos, access: accessEnder, now: time.Now}
}

// Create adds a person (E01-REQ-09 to E01-REQ-13).
func (s *Service) Create(ctx context.Context, viewer access.Viewer, in Input) (Person, error) {
	if !viewer.IsAdmin() {
		return Person{}, shared.ErrNotFound
	}
	in, err := normalize(in, s.now())
	if err != nil {
		return Person{}, err
	}
	if !in.AcknowledgeWarnings {
		if err := s.checkDuplicates(ctx, in, nil); err != nil {
			return Person{}, err
		}
	}
	birth, death := shared.Columns(in.Birth), shared.Columns(in.Death)
	id, err := s.q.InsertPerson(ctx, recorddb.InsertPersonParams{
		FirstName: in.FirstName, MiddleName: nullable(in.MiddleName), LastName: nullable(in.LastName),
		Nickname: nullable(in.Nickname), Sex: in.Sex,
		BirthYear: birth.Year, BirthMonth: birth.Month, BirthDay: birth.Day, BirthAbout: birth.About,
		DeathYear: death.Year, DeathMonth: death.Month, DeathDay: death.Day, DeathAbout: death.About,
		LivingStatus: in.LivingStatus, AddressLine: nullable(in.Address.Line),
		City: nullable(in.Address.City), Country: nullable(in.Address.Country),
	})
	if err != nil {
		return Person{}, shared.DBError("insert person", err)
	}
	return s.Get(ctx, viewer, id)
}

// Update replaces every field of a person with in (E01-REQ-15); an empty field
// clears the stored value. It runs the same checks as Create, including the
// duplicate warning against everyone else.
func (s *Service) Update(ctx context.Context, viewer access.Viewer, id uuid.UUID, in Input) (Person, error) {
	if !viewer.IsAdmin() {
		return Person{}, shared.ErrNotFound
	}
	in, err := normalize(in, s.now())
	if err != nil {
		return Person{}, err
	}
	if !in.AcknowledgeWarnings {
		if err := s.checkDuplicates(ctx, in, &id); err != nil {
			return Person{}, err
		}
	}
	birth, death := shared.Columns(in.Birth), shared.Columns(in.Death)
	rows, err := s.q.UpdatePerson(ctx, recorddb.UpdatePersonParams{
		ID: id, FirstName: in.FirstName, MiddleName: nullable(in.MiddleName), LastName: nullable(in.LastName),
		Nickname: nullable(in.Nickname), Sex: in.Sex,
		BirthYear: birth.Year, BirthMonth: birth.Month, BirthDay: birth.Day, BirthAbout: birth.About,
		DeathYear: death.Year, DeathMonth: death.Month, DeathDay: death.Day, DeathAbout: death.About,
		LivingStatus: in.LivingStatus, AddressLine: nullable(in.Address.Line),
		City: nullable(in.Address.City), Country: nullable(in.Address.Country),
	})
	if err != nil {
		return Person{}, shared.DBError("update person", err)
	}
	if rows == 0 {
		return Person{}, shared.ErrNotFound
	}
	return s.Get(ctx, viewer, id)
}

// Living reports whether a person counts as living after the 110-year rule
// (AD-3), without loading family or photos. Admin only; access calls it before
// an invitation.
func (s *Service) Living(ctx context.Context, viewer access.Viewer, id uuid.UUID) (bool, error) {
	if !viewer.IsAdmin() {
		return false, shared.ErrNotFound
	}
	row, err := s.load(ctx, id)
	if err != nil {
		return false, err
	}
	return row.person(s.now()).EffectiveLiving, nil
}

// Get returns one person shaped for the viewer (AD-3), with their close family
// and signed photo links, all signed in one batch (AD-18). A hidden person is
// not_found for every viewer, the admin included (AD-19).
func (s *Service) Get(ctx context.Context, viewer access.Viewer, id uuid.UUID) (Person, error) {
	if !viewer.IsAdmin() && !viewer.IsRelative() {
		return Person{}, shared.ErrNotFound
	}
	row, err := s.load(ctx, id)
	if err != nil {
		return Person{}, err
	}
	person := row.person(s.now())
	family, err := s.loadFamily(ctx, id)
	if err != nil {
		return Person{}, err
	}
	var refs []PhotoRef
	if row.photoID != nil {
		refs = append(refs, PhotoRef{PersonID: id, PhotoID: *row.photoID})
	}
	for _, k := range family {
		if k.photoID != nil {
			refs = append(refs, PhotoRef{PersonID: k.ID, PhotoID: *k.photoID})
		}
	}
	links, err := s.photos.Links(ctx, refs)
	if err != nil {
		return Person{}, err
	}
	if row.photoID != nil {
		if l, ok := links[*row.photoID]; ok {
			person.Photo = &l
		}
	}
	for i := range family {
		if family[i].photoID == nil {
			continue
		}
		if l, ok := links[*family[i].photoID]; ok {
			family[i].Photo = &l
		}
	}
	person.Family = family
	return shapeFor(viewer, person), nil
}

// shapeFor withholds what the viewer may not see (AD-3). The admin sees every
// field (E01-REQ-30). A relative sees their own record in full (E01-REQ-28)
// but no stored living status. For anyone else a relative sees only the city
// and country of the address (INV-7) and, while the person counts as living,
// only the birth year and its "about" mark (INV-1). A deceased person's dates
// stay whole (E01-REQ-29). The family is ordered for a relative by birth year
// only (familyForRelative).
func shapeFor(viewer access.Viewer, p Person) Person {
	if viewer.IsAdmin() {
		return p
	}
	p.LivingStatus = ""
	p.Family = familyForRelative(p.Family)
	if viewer.IsSelf(p.ID) {
		p.IsViewer = true
		return p
	}
	p.Address.Line = ""
	if p.EffectiveLiving {
		if p.Birth != nil {
			p.Birth = &shared.PartialDate{Year: p.Birth.Year, About: p.Birth.About}
		}
		p.Death = nil
	}
	return p
}

// familyForRelative orders kin for a relative by birth year and its "about"
// mark only, so the order of two kin born in the same year never reveals a
// month or day the relative may not see (INV-1). Kin birth dates are not sent,
// so trimming them changes only the order.
func familyForRelative(kin []Kin) []Kin {
	out := slices.Clone(kin)
	for i := range out {
		if out[i].Birth != nil {
			out[i].Birth = &shared.PartialDate{Year: out[i].Birth.Year, About: out[i].Birth.About}
		}
	}
	SortFamily(out)
	return out
}

type personRow struct {
	id                             uuid.UUID
	firstName                      string
	middleName, lastName, nickname *string
	sex, livingStatus              string
	birth, death                   shared.DateColumns
	addressLine, city, country     *string
	photoID                        *uuid.UUID
}

func (s *Service) load(ctx context.Context, id uuid.UUID) (personRow, error) {
	g, err := s.q.GetPerson(ctx, id)
	if errors.Is(err, pgx.ErrNoRows) {
		return personRow{}, shared.ErrNotFound
	}
	if err != nil {
		return personRow{}, shared.DBError(fmt.Sprintf("select person %s", id), err)
	}
	return personRow{
		id: g.ID, firstName: g.FirstName, middleName: g.MiddleName, lastName: g.LastName, nickname: g.Nickname,
		sex: g.Sex, livingStatus: g.LivingStatus,
		birth:       shared.DateColumns{Year: g.BirthYear, Month: g.BirthMonth, Day: g.BirthDay, About: g.BirthAbout},
		death:       shared.DateColumns{Year: g.DeathYear, Month: g.DeathMonth, Day: g.DeathDay, About: g.DeathAbout},
		addressLine: g.AddressLine, city: g.City, country: g.Country, photoID: g.PhotoID,
	}, nil
}

func (r personRow) person(now time.Time) Person {
	p := Person{
		ID:           r.id,
		FirstName:    r.firstName,
		MiddleName:   deref(r.middleName),
		LastName:     deref(r.lastName),
		Nickname:     deref(r.nickname),
		Sex:          r.sex,
		Birth:        r.birth.Date(),
		Death:        r.death.Date(),
		LivingStatus: r.livingStatus,
		Address:      Address{Line: deref(r.addressLine), City: deref(r.city), Country: deref(r.country)},
	}
	p.EffectiveLiving = EffectiveLiving(p.LivingStatus, p.Birth, now)
	return p
}

// EffectiveLiving applies AD-3: unknown status counts as living unless the
// birth year is more than 110 years before the current year.
func EffectiveLiving(status string, birth *shared.PartialDate, now time.Time) bool {
	switch status {
	case StatusLiving:
		return true
	case StatusDeceased:
		return false
	}
	if birth == nil {
		return true
	}
	return now.Year()-birth.Year <= 110
}

func nullable(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
