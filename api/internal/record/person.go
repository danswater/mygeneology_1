// Package record owns people, relationships and photos (AD-2). Every read and
// write takes the viewer; other packages call record, never its tables.
package record

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/danswater/mygeneology_1/api/internal/access"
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

// Person is a person shaped for the viewer (AD-3). In S1 only the admin reads
// people, and she sees every field.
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
	// Family is the person's close family, sorted for the Family card (E01-REQ-20).
	Family []Kin
}

// Service reads and writes people.
type Service struct {
	pool   *pgxpool.Pool
	photos *Photos
	now    func() time.Time
}

// NewService builds the record service.
func NewService(pool *pgxpool.Pool, photos *Photos) *Service {
	return &Service{pool: pool, photos: photos, now: time.Now}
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
	var id uuid.UUID
	err = s.pool.QueryRow(ctx, `
		insert into person (first_name, middle_name, last_name, nickname, sex,
			birth_year, birth_month, birth_day, birth_about,
			death_year, death_month, death_day, death_about,
			living_status, address_line, city, country)
		values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
		returning id`,
		in.FirstName, nullable(in.MiddleName), nullable(in.LastName), nullable(in.Nickname), in.Sex,
		birth.Year, birth.Month, birth.Day, birth.About,
		death.Year, death.Month, death.Day, death.About,
		in.LivingStatus, nullable(in.Address.Line), nullable(in.Address.City), nullable(in.Address.Country),
	).Scan(&id)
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
	tag, err := s.pool.Exec(ctx, `
		update person set first_name = $2, middle_name = $3, last_name = $4, nickname = $5, sex = $6,
			birth_year = $7, birth_month = $8, birth_day = $9, birth_about = $10,
			death_year = $11, death_month = $12, death_day = $13, death_about = $14,
			living_status = $15, address_line = $16, city = $17, country = $18, updated_at = now()
		where id = $1`,
		id, in.FirstName, nullable(in.MiddleName), nullable(in.LastName), nullable(in.Nickname), in.Sex,
		birth.Year, birth.Month, birth.Day, birth.About,
		death.Year, death.Month, death.Day, death.About,
		in.LivingStatus, nullable(in.Address.Line), nullable(in.Address.City), nullable(in.Address.Country),
	)
	if err != nil {
		return Person{}, shared.DBError("update person", err)
	}
	if tag.RowsAffected() == 0 {
		return Person{}, shared.ErrNotFound
	}
	return s.Get(ctx, viewer, id)
}

// Get returns one person shaped for the viewer, with their close family and
// signed photo links, all signed in one batch (AD-18).
func (s *Service) Get(ctx context.Context, viewer access.Viewer, id uuid.UUID) (Person, error) {
	if !viewer.IsAdmin() {
		// Relatives read people from story S3, shaped by living-person privacy.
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
	return person, nil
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
	var r personRow
	err := s.pool.QueryRow(ctx, `
		select id, first_name, middle_name, last_name, nickname, sex,
			birth_year, birth_month, birth_day, birth_about,
			death_year, death_month, death_day, death_about,
			living_status, address_line, city, country, photo_id
		from person where id = $1`, id).Scan(
		&r.id, &r.firstName, &r.middleName, &r.lastName, &r.nickname, &r.sex,
		&r.birth.Year, &r.birth.Month, &r.birth.Day, &r.birth.About,
		&r.death.Year, &r.death.Month, &r.death.Day, &r.death.About,
		&r.livingStatus, &r.addressLine, &r.city, &r.country, &r.photoID,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return personRow{}, shared.ErrNotFound
	}
	if err != nil {
		return personRow{}, shared.DBError(fmt.Sprintf("select person %s", id), err)
	}
	return r, nil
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
