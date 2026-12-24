package httpapi

import (
	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/analytics"
	"github.com/danswater/mygeneology_1/api/internal/apigen"
	"github.com/danswater/mygeneology_1/api/internal/record"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

func toViewer(v access.Viewer) apigen.Viewer {
	return apigen.Viewer{Role: apigen.ViewerRole(v.Role), PersonId: v.PersonID}
}

func fromPersonInput(in apigen.PersonInput) record.Input {
	out := record.Input{
		FirstName:           in.FirstName,
		MiddleName:          str(in.MiddleName),
		LastName:            str(in.LastName),
		Nickname:            str(in.Nickname),
		Birth:               fromDate(in.Birth),
		Death:               fromDate(in.Death),
		AcknowledgeWarnings: in.AcknowledgeWarnings != nil && *in.AcknowledgeWarnings,
	}
	if in.Sex != nil {
		out.Sex = string(*in.Sex)
	}
	if in.LivingStatus != nil {
		out.LivingStatus = string(*in.LivingStatus)
	}
	if in.Address != nil {
		out.Address = record.Address{Line: str(in.Address.Line), City: str(in.Address.City), Country: str(in.Address.Country)}
	}
	return out
}

func fromDate(d *apigen.PartialDate) *shared.PartialDate {
	if d == nil {
		return nil
	}
	out := &shared.PartialDate{Year: d.Year, About: d.About}
	if d.Month != nil {
		out.Month = *d.Month
	}
	if d.Day != nil {
		out.Day = *d.Day
	}
	return out
}

// toPerson writes a shaped person; a withheld field is left out, never null (AD-3).
func toPerson(p record.Person) apigen.Person {
	living := p.EffectiveLiving
	out := apigen.Person{
		Id:              p.ID,
		FirstName:       p.FirstName,
		MiddleName:      ptr(p.MiddleName),
		LastName:        ptr(p.LastName),
		Nickname:        ptr(p.Nickname),
		Sex:             apigen.Sex(p.Sex),
		Birth:           toDate(p.Birth),
		Death:           toDate(p.Death),
		EffectiveLiving: &living,
		Family:          toFamily(p.Family),
	}
	if p.LivingStatus != "" {
		status := apigen.LivingStatus(p.LivingStatus)
		out.LivingStatus = &status
	}
	if p.IsViewer {
		isViewer := true
		out.IsViewer = &isViewer
	}
	if p.Address != (record.Address{}) {
		out.Address = &apigen.Address{Line: ptr(p.Address.Line), City: ptr(p.Address.City), Country: ptr(p.Address.Country)}
	}
	if p.Photo != nil {
		photo := toPhoto(*p.Photo)
		out.Photo = &photo
	}
	return out
}

func toFamily(family []record.Kin) []apigen.Kin {
	out := make([]apigen.Kin, 0, len(family))
	for _, k := range family {
		kin := apigen.Kin{
			Id:          k.ID,
			FirstName:   k.FirstName,
			LastName:    ptr(k.LastName),
			DisplayName: k.DisplayName,
			Sex:         apigen.Sex(k.Sex),
			Relation:    apigen.KinRelation(k.Relation),
			Kind:        apigen.KinKind(k.Kind),
			LinkId:      k.LinkID,
		}
		if k.Photo != nil {
			photo := toPhoto(*k.Photo)
			kin.Photo = &photo
		}
		out = append(out, kin)
	}
	return out
}

func toAccess(a access.Access) apigen.Access {
	out := apigen.Access{Status: apigen.AccessStatus(a.Status), InvitedAt: a.InvitedAt, LastOpenedAt: a.LastOpenedAt}
	if a.Email != "" {
		email := a.Email
		out.Email = &email
	}
	return out
}

func toSearchResult(r record.SearchResult) apigen.SearchResult {
	out := apigen.SearchResult{Id: r.ID, Name: r.Name, FirstName: r.FirstName, LastName: ptr(r.LastName), Nickname: ptr(r.Nickname), BirthYear: r.BirthYear}
	if r.Photo != nil {
		photo := toPhoto(*r.Photo)
		out.Photo = &photo
	}
	return out
}

func toHiddenPerson(h record.HiddenPerson) apigen.HiddenPerson {
	return apigen.HiddenPerson{Id: h.ID, Name: h.Name, BirthYear: h.BirthYear, HiddenAt: h.HiddenAt}
}

func toDate(d *shared.PartialDate) *apigen.PartialDate {
	if d == nil {
		return nil
	}
	out := &apigen.PartialDate{Year: d.Year, About: d.About}
	if d.Month > 0 {
		m := d.Month
		out.Month = &m
	}
	if d.Day > 0 {
		day := d.Day
		out.Day = &day
	}
	return out
}

func toPhoto(l record.PhotoLinks) apigen.Photo {
	return apigen.Photo{Large: ptr(l.Large), Thumb: ptr(l.Thumb)}
}

func str(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func ptr(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

func toActivity(a analytics.Activity) apigen.Activity {
	return apigen.Activity{
		Month:               a.Month,
		PeopleCount:         a.PeopleCount,
		RelativesWithAccess: a.RelativesWithAccess,
		RelativesCameBack:   a.RelativesCameBack,
		PhoneAppearP75Ms:    a.PhoneAppearP75Ms,
		AnyActivity:         a.AnyActivity,
	}
}
