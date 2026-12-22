package record

import (
	"bytes"
	"cmp"
	"context"
	"slices"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Relations on the Family card (E01-REQ-20).
const (
	RelationParent  = "parent"
	RelationSpouse  = "spouse"
	RelationSibling = "sibling"
	RelationChild   = "child"
)

// Sibling kinds, worked out from shared parents (AD-4). A step-sibling reuses KindStep.
const (
	SiblingFull = "full"
	SiblingHalf = "half"
)

// relationRank is the Family card's group order: Parents, Spouses, Siblings, Children.
func relationRank(relation string) int {
	switch relation {
	case RelationParent:
		return 0
	case RelationSpouse:
		return 1
	case RelationSibling:
		return 2
	}
	return 3
}

// Kin is one close relative on a person's Family card. The web builds the
// label from Sex, Relation and Kind; the API never sends labels.
type Kin struct {
	ID uuid.UUID
	// FirstName and LastName give the initials avatar, as on the profile.
	FirstName   string
	LastName    string
	DisplayName string
	Sex         string
	Relation    string
	// Kind is the parent link's kind for parents and children, current or
	// former for spouses, and full, half or step for siblings.
	Kind string
	// LinkID is the parent or spouse link, so the admin can change or remove
	// it; siblings have none.
	LinkID *uuid.UUID
	Photo  *PhotoLinks
	Birth  *shared.PartialDate

	photoID *uuid.UUID
}

// ParentEdge is one stored parent link: a child, a parent and the link's kind.
type ParentEdge struct {
	Child  uuid.UUID
	Parent uuid.UUID
	Kind   string
}

// SiblingKinds works out a person's siblings from parent links (AD-4): anyone
// who shares at least one parent. A shared parent counts as non-step only when
// both links to it are non-step. With no non-step shared parent the sibling is
// a step-sibling; with the same non-step parents, a full sibling; otherwise a
// half sibling. edges must hold the person's own links and every sibling's.
func SiblingKinds(self uuid.UUID, edges []ParentEdge) map[uuid.UUID]string {
	parents := map[uuid.UUID]map[uuid.UUID]string{}
	for _, e := range edges {
		if parents[e.Child] == nil {
			parents[e.Child] = map[uuid.UUID]string{}
		}
		parents[e.Child][e.Parent] = e.Kind
	}
	mine := parents[self]
	kinds := map[uuid.UUID]string{}
	for child, theirs := range parents {
		if child == self {
			continue
		}
		shares, sharesNonStep := false, false
		for parent, kind := range theirs {
			myKind, ok := mine[parent]
			if !ok {
				continue
			}
			shares = true
			if kind != KindStep && myKind != KindStep {
				sharesNonStep = true
			}
		}
		switch {
		case !shares:
		case !sharesNonStep:
			kinds[child] = KindStep
		case sameNonStepParents(mine, theirs):
			kinds[child] = SiblingFull
		default:
			kinds[child] = SiblingHalf
		}
	}
	return kinds
}

func sameNonStepParents(a, b map[uuid.UUID]string) bool {
	nonStep := func(m map[uuid.UUID]string) map[uuid.UUID]bool {
		out := map[uuid.UUID]bool{}
		for p, k := range m {
			if k != KindStep {
				out[p] = true
			}
		}
		return out
	}
	na, nb := nonStep(a), nonStep(b)
	if len(na) != len(nb) {
		return false
	}
	for p := range na {
		if !nb[p] {
			return false
		}
	}
	return true
}

// SortFamily orders kin by group (Parents, Spouses, Siblings, Children), then
// oldest first by the birth date parts both have, people without a birth year
// last, then by shown name (E01-REQ-20). Partial dates can tie with dates on
// either side of them, so the order is not strictly transitive; kin are first
// put in id order so the same family always comes out the same way.
func SortFamily(kin []Kin) {
	slices.SortFunc(kin, func(a, b Kin) int { return bytes.Compare(a.ID[:], b.ID[:]) })
	slices.SortStableFunc(kin, compareKin)
}

func compareKin(a, b Kin) int {
	if c := cmp.Compare(relationRank(a.Relation), relationRank(b.Relation)); c != 0 {
		return c
	}
	switch {
	case a.Birth != nil && b.Birth == nil:
		return -1
	case a.Birth == nil && b.Birth != nil:
		return 1
	case a.Birth != nil:
		if c := shared.Compare(*a.Birth, *b.Birth); c != 0 {
			return c
		}
	}
	if c := strings.Compare(foldName(a.DisplayName), foldName(b.DisplayName)); c != 0 {
		return c
	}
	return bytes.Compare(a.ID[:], b.ID[:])
}

// loadFamily reads a person's parents, spouses and children from the stored
// links, and works out the siblings from shared parents. Kin come sorted, with
// photo ids still to be signed.
func (s *Service) loadFamily(ctx context.Context, id uuid.UUID) ([]Kin, error) {
	kin, err := s.directKin(ctx, id)
	if err != nil {
		return nil, err
	}
	siblings, err := s.siblingKin(ctx, id)
	if err != nil {
		return nil, err
	}
	kin = append(kin, siblings...)
	if err := s.fillKin(ctx, kin); err != nil {
		return nil, err
	}
	SortFamily(kin)
	return kin, nil
}

func (s *Service) directKin(ctx context.Context, id uuid.UUID) ([]Kin, error) {
	rows, err := s.pool.Query(ctx, `
		select 'parent', pl.id, pl.parent_id, pl.kind from parent_link pl where pl.child_id = $1
		union all
		select 'child', pl.id, pl.child_id, pl.kind from parent_link pl where pl.parent_id = $1
		union all
		select 'spouse', sl.id,
			case when sl.person_a_id = $1 then sl.person_b_id else sl.person_a_id end, sl.status
		from spouse_link sl where sl.person_a_id = $1 or sl.person_b_id = $1`, id)
	if err != nil {
		return nil, shared.DBError("select links", err)
	}
	kin, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (Kin, error) {
		var (
			k      Kin
			linkID uuid.UUID
		)
		err := row.Scan(&k.Relation, &linkID, &k.ID, &k.Kind)
		k.LinkID = &linkID
		return k, err
	})
	if err != nil {
		return nil, shared.DBError("read links", err)
	}
	return kin, nil
}

func (s *Service) siblingKin(ctx context.Context, id uuid.UUID) ([]Kin, error) {
	// The person's own parent links, and those of everyone who shares a parent.
	rows, err := s.pool.Query(ctx, `
		select pl.child_id, pl.parent_id, pl.kind from parent_link pl
		where pl.child_id in (
			select c.child_id from parent_link c
			where c.parent_id in (select p.parent_id from parent_link p where p.child_id = $1))`, id)
	if err != nil {
		return nil, shared.DBError("select sibling links", err)
	}
	edges, err := pgx.CollectRows(rows, func(row pgx.CollectableRow) (ParentEdge, error) {
		var e ParentEdge
		err := row.Scan(&e.Child, &e.Parent, &e.Kind)
		return e, err
	})
	if err != nil {
		return nil, shared.DBError("read sibling links", err)
	}
	kinds := SiblingKinds(id, edges)
	kin := make([]Kin, 0, len(kinds))
	for sibling, kind := range kinds {
		kin = append(kin, Kin{ID: sibling, Relation: RelationSibling, Kind: kind})
	}
	return kin, nil
}

// fillKin adds each relative's shown name, sex, birth date and photo id.
func (s *Service) fillKin(ctx context.Context, kin []Kin) error {
	if len(kin) == 0 {
		return nil
	}
	ids := make([]uuid.UUID, 0, len(kin))
	for _, k := range kin {
		ids = append(ids, k.ID)
	}
	rows, err := s.pool.Query(ctx, `
		select id, first_name, last_name, nickname, sex, birth_year, birth_month, birth_day, photo_id
		from person where id = any($1)`, ids)
	if err != nil {
		return shared.DBError("select kin", err)
	}
	type kinRow struct {
		first   string
		last    string
		name    string
		sex     string
		birth   *shared.PartialDate
		photoID *uuid.UUID
	}
	byID := map[uuid.UUID]kinRow{}
	for rows.Next() {
		var (
			id        uuid.UUID
			first     string
			last      *string
			nickname  *string
			r         kinRow
			birthCols shared.DateColumns
		)
		if err := rows.Scan(&id, &first, &last, &nickname, &r.sex, &birthCols.Year, &birthCols.Month, &birthCols.Day, &r.photoID); err != nil {
			rows.Close()
			return shared.DBError("scan kin", err)
		}
		r.first, r.last = first, deref(last)
		r.name = DisplayName(first, deref(nickname))
		r.birth = birthCols.Date()
		byID[id] = r
	}
	if err := rows.Err(); err != nil {
		return shared.DBError("read kin", err)
	}
	for i := range kin {
		r := byID[kin[i].ID]
		kin[i].FirstName, kin[i].LastName = r.first, r.last
		kin[i].DisplayName, kin[i].Sex, kin[i].Birth, kin[i].photoID = r.name, r.sex, r.birth, r.photoID
	}
	return nil
}

// DisplayName is the name the family uses: the nickname, else the first name.
func DisplayName(first, nickname string) string {
	if nickname != "" {
		return nickname
	}
	return first
}
