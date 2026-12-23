package record

import (
	"context"
	"errors"
	"net/http"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/record/internal/recorddb"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

// Parent link kinds (E01-REQ-16). A step link also names a step-sibling.
const (
	KindBiological = "biological"
	KindAdoptive   = "adoptive"
	KindStep       = "step"
)

// Spouse link statuses (E01-REQ-17).
const (
	SpouseCurrent = "current"
	SpouseFormer  = "former"
)

// youngParentYears is the age under which a parent triggers the warning (E01-REQ-19).
const youngParentYears = 12

// linkLockKey is the transaction advisory lock every link write takes, so two
// links saved at the same moment cannot together make a loop of ancestors.
const linkLockKey int64 = 0x6c696e6b // "link"

// ParentLinkInput links a parent and a child.
type ParentLinkInput struct {
	ParentID            uuid.UUID
	ChildID             uuid.UUID
	Kind                string
	AcknowledgeWarnings bool
}

// SpouseLinkInput links two spouses, in either order.
type SpouseLinkInput struct {
	PersonID uuid.UUID
	SpouseID uuid.UUID
	Status   string
}

// Link is a saved parent or spouse link. Created is false when the pair was
// already linked and the existing link is returned unchanged.
type Link struct {
	ID      uuid.UUID
	Created bool
}

// ErrOwnAncestor refuses a parent link that makes a person their own ancestor (E01-REQ-18).
var ErrOwnAncestor = &shared.Error{
	Status:  http.StatusUnprocessableEntity,
	Code:    shared.CodeOwnAncestor,
	Message: "This link would make a person their own ancestor.",
}

// LinkParent links a parent and a child (E01-REQ-16). A pair already linked is
// returned as it is, whatever kind is sent. It refuses a link that makes a
// person their own ancestor (E01-REQ-18) and warns, unless acknowledged, when
// the parent is younger than 12 at the child's birth (E01-REQ-19, AD-17).
func (s *Service) LinkParent(ctx context.Context, viewer access.Viewer, in ParentLinkInput) (Link, error) {
	if !viewer.IsAdmin() {
		return Link{}, shared.ErrNotFound
	}
	if !validParentKind(in.Kind) {
		return Link{}, shared.InvalidField("kind", "Choose biological, adoptive or step.")
	}
	if in.ParentID == in.ChildID {
		return Link{}, ErrOwnAncestor
	}
	var link Link
	err := s.inLinkTx(ctx, func(q *recorddb.Queries) error {
		if err := mustExist(ctx, q, "parentId", in.ParentID); err != nil {
			return err
		}
		if err := mustExist(ctx, q, "childId", in.ChildID); err != nil {
			return err
		}
		existing, err := optionalID(q.ParentLinkID(ctx, recorddb.ParentLinkIDParams{ParentID: in.ParentID, ChildID: in.ChildID}))
		if err != nil {
			return shared.DBError("select parent link", err)
		}
		if existing != nil {
			link = Link{ID: *existing}
			return nil
		}
		loop, err := q.IsAncestor(ctx, recorddb.IsAncestorParams{ParentID: in.ParentID, ChildID: in.ChildID})
		if err != nil {
			return shared.DBError("select ancestors", err)
		}
		if loop {
			return ErrOwnAncestor
		}
		if !in.AcknowledgeWarnings {
			if err := checkYoungParent(ctx, q, in.ParentID, in.ChildID); err != nil {
				return err
			}
		}
		link.Created = true
		link.ID, err = q.InsertParentLink(ctx, recorddb.InsertParentLinkParams{
			ParentID: in.ParentID, ChildID: in.ChildID, Kind: in.Kind,
		})
		if err != nil {
			return shared.DBError("insert parent link", err)
		}
		return nil
	})
	return link, err
}

// ChangeParentLink sets a parent link's kind.
func (s *Service) ChangeParentLink(ctx context.Context, viewer access.Viewer, id uuid.UUID, kind string) error {
	if !viewer.IsAdmin() {
		return shared.ErrNotFound
	}
	if !validParentKind(kind) {
		return shared.InvalidField("kind", "Choose biological, adoptive or step.")
	}
	return s.inLinkTx(ctx, func(q *recorddb.Queries) error {
		return mustAffect(q.SetParentLinkKind(ctx, recorddb.SetParentLinkKindParams{ID: id, Kind: kind}))
	})
}

// RemoveParentLink removes a parent link.
func (s *Service) RemoveParentLink(ctx context.Context, viewer access.Viewer, id uuid.UUID) error {
	if !viewer.IsAdmin() {
		return shared.ErrNotFound
	}
	return s.inLinkTx(ctx, func(q *recorddb.Queries) error {
		return mustAffect(q.DeleteParentLink(ctx, id))
	})
}

// LinkSpouses links two spouses (E01-REQ-17). A pair already linked, in either
// order, is returned as it is, whatever status is sent.
func (s *Service) LinkSpouses(ctx context.Context, viewer access.Viewer, in SpouseLinkInput) (Link, error) {
	if !viewer.IsAdmin() {
		return Link{}, shared.ErrNotFound
	}
	if !validSpouseStatus(in.Status) {
		return Link{}, shared.InvalidField("status", "Choose current or former.")
	}
	if in.PersonID == in.SpouseID {
		return Link{}, shared.InvalidField("spouseId", "A person can't be their own spouse.")
	}
	var link Link
	err := s.inLinkTx(ctx, func(q *recorddb.Queries) error {
		if err := mustExist(ctx, q, "personId", in.PersonID); err != nil {
			return err
		}
		if err := mustExist(ctx, q, "spouseId", in.SpouseID); err != nil {
			return err
		}
		existing, err := optionalID(q.SpouseLinkID(ctx, recorddb.SpouseLinkIDParams{PersonID: in.PersonID, SpouseID: in.SpouseID}))
		if err != nil {
			return shared.DBError("select spouse link", err)
		}
		if existing != nil {
			link = Link{ID: *existing}
			return nil
		}
		link.Created = true
		link.ID, err = q.InsertSpouseLink(ctx, recorddb.InsertSpouseLinkParams{
			PersonID: in.PersonID, SpouseID: in.SpouseID, Status: in.Status,
		})
		if err != nil {
			return shared.DBError("insert spouse link", err)
		}
		return nil
	})
	return link, err
}

// ChangeSpouseLink marks a spouse link current or former.
func (s *Service) ChangeSpouseLink(ctx context.Context, viewer access.Viewer, id uuid.UUID, status string) error {
	if !viewer.IsAdmin() {
		return shared.ErrNotFound
	}
	if !validSpouseStatus(status) {
		return shared.InvalidField("status", "Choose current or former.")
	}
	return s.inLinkTx(ctx, func(q *recorddb.Queries) error {
		return mustAffect(q.SetSpouseLinkStatus(ctx, recorddb.SetSpouseLinkStatusParams{ID: id, Status: status}))
	})
}

// RemoveSpouseLink removes a spouse link.
func (s *Service) RemoveSpouseLink(ctx context.Context, viewer access.Viewer, id uuid.UUID) error {
	if !viewer.IsAdmin() {
		return shared.ErrNotFound
	}
	return s.inLinkTx(ctx, func(q *recorddb.Queries) error {
		return mustAffect(q.DeleteSpouseLink(ctx, id))
	})
}

// YoungParent reports whether a parent is younger than 12 at the child's
// birth, comparing the parts both birth dates have (E01-REQ-19), and the
// parent's age then. With either birth date unknown there is no warning.
func YoungParent(parent, child *shared.PartialDate) (age int, young bool) {
	if parent == nil || child == nil {
		return 0, false
	}
	twelfth := shared.PartialDate{Year: parent.Year + youngParentYears, Month: parent.Month, Day: parent.Day}
	if shared.Compare(*child, twelfth) >= 0 {
		return 0, false
	}
	age = child.Year - parent.Year
	// One year less when the parent's birthday, as far as both dates tell, falls after the child's birth.
	if shared.Compare(shared.PartialDate{Year: child.Year, Month: parent.Month, Day: parent.Day}, *child) > 0 {
		age--
	}
	return age, true
}

func checkYoungParent(ctx context.Context, q *recorddb.Queries, parentID, childID uuid.UUID) error {
	rows, err := q.BirthDates(ctx, []uuid.UUID{parentID, childID})
	if err != nil {
		return shared.DBError("select birth dates", err)
	}
	births := make(map[uuid.UUID]*shared.PartialDate, len(rows))
	for _, r := range rows {
		births[r.ID] = shared.DateColumns{Year: r.BirthYear, Month: r.BirthMonth, Day: r.BirthDay}.Date()
	}
	age, young := YoungParent(births[parentID], births[childID])
	if !young {
		return nil
	}
	return &shared.Error{
		Status:  http.StatusConflict,
		Code:    shared.CodeYoungParent,
		Message: "The parent would be younger than 12 at the child's birth.",
		Details: map[string]any{"parentId": parentID.String(), "age": age},
	}
}

// inLinkTx runs fn in one transaction under the link advisory lock; fn's
// queries run in that transaction.
func (s *Service) inLinkTx(ctx context.Context, fn func(*recorddb.Queries) error) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return shared.DBError("begin link transaction", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := s.q.WithTx(tx)
	if err := q.LockLinks(ctx, linkLockKey); err != nil {
		return shared.DBError("lock links", err)
	}
	if err := fn(q); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return shared.DBError("commit link transaction", err)
	}
	return nil
}

// mustExist refuses a link to a person who is not in the record, naming the field.
func mustExist(ctx context.Context, q *recorddb.Queries, field string, id uuid.UUID) error {
	exists, err := q.PersonExists(ctx, id)
	if err != nil {
		return shared.DBError("select person exists", err)
	}
	if !exists {
		return shared.InvalidField(field, "Choose a person who is in the family record.")
	}
	return nil
}

func optionalID(id uuid.UUID, err error) (*uuid.UUID, error) {
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &id, nil
}

func mustAffect(rows int64, err error) error {
	if err != nil {
		return shared.DBError("write link", err)
	}
	if rows == 0 {
		return shared.ErrNotFound
	}
	return nil
}

func validParentKind(kind string) bool {
	return kind == KindBiological || kind == KindAdoptive || kind == KindStep
}

func validSpouseStatus(status string) bool {
	return status == SpouseCurrent || status == SpouseFormer
}
