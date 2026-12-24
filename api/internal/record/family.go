package record

import (
	"bytes"
	"cmp"
	"context"
	"slices"
	"strings"

	"github.com/google/uuid"

	"github.com/danswater/mygeneology_1/api/internal/record/internal/recorddb"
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
	kin, err = s.fillKin(ctx, append(kin, siblings...))
	if err != nil {
		return nil, err
	}
	SortFamily(kin)
	return kin, nil
}

func (s *Service) directKin(ctx context.Context, id uuid.UUID) ([]Kin, error) {
	rows, err := s.q.DirectKin(ctx, id)
	if err != nil {
		return nil, shared.DBError("select links", err)
	}
	kin := make([]Kin, 0, len(rows))
	for _, r := range rows {
		linkID := r.LinkID
		kin = append(kin, Kin{ID: r.PersonID, Relation: r.Relation, Kind: r.Kind, LinkID: &linkID})
	}
	return kin, nil
}

func (s *Service) siblingKin(ctx context.Context, id uuid.UUID) ([]Kin, error) {
	rows, err := s.q.SiblingLinks(ctx, id)
	if err != nil {
		return nil, shared.DBError("select sibling links", err)
	}
	edges := make([]ParentEdge, 0, len(rows))
	for _, r := range rows {
		edges = append(edges, ParentEdge{Child: r.ChildID, Parent: r.ParentID, Kind: r.Kind})
	}
	kinds := SiblingKinds(id, edges)
	kin := make([]Kin, 0, len(kinds))
	for sibling, kind := range kinds {
		kin = append(kin, Kin{ID: sibling, Relation: RelationSibling, Kind: kind})
	}
	return kin, nil
}

// fillKin adds each relative's shown name, sex, birth date and photo id, and
// leaves out hidden kin, so no link that touches a hidden person shows (AD-19).
func (s *Service) fillKin(ctx context.Context, kin []Kin) ([]Kin, error) {
	if len(kin) == 0 {
		return kin, nil
	}
	ids := make([]uuid.UUID, 0, len(kin))
	for _, k := range kin {
		ids = append(ids, k.ID)
	}
	rows, err := s.q.KinPeople(ctx, ids)
	if err != nil {
		return nil, shared.DBError("select kin", err)
	}
	byID := make(map[uuid.UUID]recorddb.KinPeopleRow, len(rows))
	for _, r := range rows {
		byID[r.ID] = r
	}
	shown := kin[:0]
	for _, k := range kin {
		r, ok := byID[k.ID]
		if !ok {
			continue
		}
		birth := shared.DateColumns{Year: r.BirthYear, Month: r.BirthMonth, Day: r.BirthDay}
		k.FirstName, k.LastName = r.FirstName, deref(r.LastName)
		k.DisplayName, k.Sex, k.Birth, k.photoID = DisplayName(r.FirstName, deref(r.Nickname)), r.Sex, birth.Date(), r.PhotoID
		shown = append(shown, k)
	}
	return shown, nil
}

// DisplayName is the name the family uses: the nickname, else the first name.
func DisplayName(first, nickname string) string {
	if nickname != "" {
		return nickname
	}
	return first
}
