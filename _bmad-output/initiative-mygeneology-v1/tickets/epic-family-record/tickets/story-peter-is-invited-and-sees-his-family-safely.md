---
id: 3
type: story
title: "Peter is invited and sees his family safely"
parent: epic-family-record
covers: [E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-07, E01-REQ-26, E01-REQ-27, E01-REQ-28, E01-REQ-29, E01-REQ-30, E01-REQ-31]
okrs: [OKR-4, OKR-5]
invariants: [INV-1, INV-2, INV-4, INV-7]
context: [_bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/mockups/key-screens-v3.html, _bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md]
after: ["12"]
refined: true
hitl: true
risk: high
tracker_id: "4"
remote: "https://github.com/danswater/mygeneology_1/issues/4"
tracker_status: in-progress
---

# Peter is invited and sees his family safely

## Description

Tita Marie invites Peter from his profile. Peter signs in from the emailed link, lands on his own profile and opens his family, each profile shaped by privacy. After this story relatives other than the admin can use MyGeneology for the first time.

**Invitation.** On a living person's profile the admin enters an email address and sends an invitation (E01-OQ-5 decision). The admin sees the person's access state, and an email another relative holds is refused. A failed send keeps the invitation and offers Try again.

**Sign-in.** The sign-in page now sends links to invited and signed-in relatives as well as the admin, and gives every address the same reply. A relative's first sign-in marks them as signed in and opens their own profile.

**Privacy shaping.** The Go API shapes each person for the viewer (AD-3). A relative sees their own record in full. For other living people they see only the birth year and the city or country. For deceased people they see the full dates and still only the city or country. The 110-year rule decides who counts as living. Withheld fields are left out of the response, not blanked.

**Person step (hitl).** A person sets up the Gmail sender for Supabase Auth's emails, with the invitation email linking to the sign-in link page. They also check that a real invitation reaches a phone.

## Requirements

**Invitation**

- **E01-REQ-04 — Invite from a profile:** WHEN the admin enters an email address on a person's profile, MyGeneology shall send that person an invitation email with a sign-in link.
- **Decision — Living people only:** MyGeneology shall show the Invite action only on profiles of people who count as living after the 110-year rule (E01-OQ-5).
- **Decision — No invitation for the deceased:** IF the admin sends an invitation for a person who counts as deceased, THEN the Go API shall refuse it with `invalid_field`.
- **E01-REQ-05 — Email already held:** IF another relative already holds the email address, THEN MyGeneology shall refuse the invitation and name that relative.
- **Decision — New address replaces the old:** WHEN the admin invites an invited or signed-in relative with a different email address, the Go API shall replace the saved address and set the status to invited.
- **Decision — Old address ends:** WHEN a relative's address is replaced, the Go API shall answer every request from the old address's sign-in with `not_found`.
- **Decision — Same address resends:** WHEN the admin invites a relative again with the same email address, the Go API shall send the invitation email again and keep the relative's status.
- **Decision — The admin may invite herself:** MyGeneology shall let the admin invite her own person record, with her own email address or another.
- **Decision — Admin stays admin:** WHILE a relative row holds the admin email address, the Go API shall treat that address's sign-in as the admin.
- **Contract — Same address, any case:** The Go API shall treat email addresses that differ only in letter case or surrounding spaces as the same address.
- **E01-REQ-06 — Email not sent:** IF the invitation email fails to send, THEN MyGeneology shall show the admin the failure with a resend option.
- **AD-16 — Saved on failure:** IF the invitation email fails to send, THEN the Go API shall keep the invitation with status invited.
- **Design — Try again:** WHEN the admin taps Try again, MyGeneology shall send the invitation email again to the saved address.
- **Design — Access card:** MyGeneology shall show the admin, on Invite and access, the person's access state as no access, invited (with the email address and date), or signed in.

**Sign-in**

- **AD-15 — Links for relatives:** WHEN an invited or signed-in relative's email address asks for a sign-in link, the Go API shall email that address a sign-in link.
- **E01-REQ-03 — Uninvited email:** IF an email address has no current invitation, THEN MyGeneology shall send no sign-in email and show the same reply as for an invited address.
- **AD-7 — Link page first:** WHEN a relative opens the link in an invitation or sign-in email, MyGeneology shall show the sign-in link page with one "Sign in" button.
- **AD-16 — First sign-in:** WHEN an invited relative's first verified request arrives, the Go API shall mark that relative as signed in.
- **E01-REQ-07 — Land on own profile:** WHEN a relative signs in, MyGeneology shall open that relative's own profile.
- **INV-2 — No access, no record:** IF a signed-in user is neither the admin nor an invited or signed-in relative, THEN the Go API shall answer every call except the sign-in request with `not_found`.
- **AD-16 — Admin calls refused:** IF a relative calls an admin-only API call, THEN the Go API shall answer `not_found`.
- **Design — Admin pages refused:** IF a relative opens an admin-only page, such as Add a person or Edit, THEN MyGeneology shall show the Not available page.

**What a relative sees**

- **E01-REQ-28 — Own record in full:** WHEN a relative opens their own profile, MyGeneology shall show that relative's full birth date and full address.
- **Design — This is you:** WHILE a relative views their own profile, MyGeneology shall show the "This is you" badge.
- **INV-1 — Living-person privacy:** IF a person is living, THEN MyGeneology shall show relatives other than that person only the birth year in place of the full birth date.
- **INV-7 — Address privacy:** MyGeneology shall show relatives only the city or country of another person's address, living or deceased.
- **E01-REQ-26 — Unknown and recent:** WHILE a living status is unknown and the birth year is missing or 110 years ago or less, MyGeneology shall treat that person as living.
- **E01-REQ-27 — Unknown and old:** WHILE a person's living status is unknown and the birth year is more than 110 years ago, MyGeneology shall treat that person as deceased.
- **E01-REQ-29 — Deceased dates in full:** IF a person is deceased, THEN MyGeneology shall show relatives that person's full birth date and full death date.
- **AD-3 — Left out, not masked:** The Go API shall leave every withheld field out of a relative's response, never sending it empty, null or masked.
- **Contract — Living status for the admin:** The Go API shall leave the stored living status out of every response to a relative.
- **Decision — Lock line:** WHILE a relative views another living person who has a birth year, MyGeneology shall show "Full birth date is private while living" under Born, whether or not a month or day is recorded.
- **Design — Lives in or Lived in:** MyGeneology shall label the address "Lives in" for a living person and "Lived in" for a deceased person.
- **Design — Relative's profile actions:** MyGeneology shall show a relative no Edit action, no Invite action and no Living or Deceased badge.
- **Design — Relative's menu:** MyGeneology shall offer a relative only Sign out in the Menu.
- **E01-REQ-31 — No empty labels:** IF a profile field is empty, THEN MyGeneology shall leave out that field and its label.
- **AD-18 — Photos for relatives:** WHEN a relative opens a profile, MyGeneology shall show that person's photo and the photos on the Family card.

**The admin**

- **E01-REQ-30 — Admin sees all:** MyGeneology shall show the admin every detail of every person.

## Invariants & Boundaries

- Binding invariants: `INV-1` (living-person privacy), `INV-2` (invite-only access), `INV-4` (load floor, held here and measured in S5), `INV-7` (address privacy).
- OKRs: this story gives relatives access to come back to (OKR-4) and holds the load floor (OKR-5). S5 records and reads both.
- Must not change: the admin's sign-in, first-sign-in and every S1 and S2 behaviour; the 202 reply to every sign-in request; the error shape; the Family card's groups, order and labels, which relatives now see too.
- Out of this story: search and the Search tab (S4), so a relative reaches people through the Family card; removing access, hiding and restoring, and the removed status (S4); open events, load-time events and the access card's "last opened" (S5); the tree (Family tree epic).

## Verification

Test family: Lolo Ando (male, deceased, born 3 May 1915, died 20 January 1990, address 2 Rizal St, Loay, Philippines) and Lola Medy (female, living, born 14 June 1941, address 7 Gallares St, Tagbilaran, Philippines) are Richard's biological parents. Richard (male, living, born 2 February 1969, Tagbilaran) and Ana (female, living, born 1972) are Peter's biological parents. Peter (male, living, born 12 March 1998, address 14 Mabini St, Tagbilaran, Philippines, email peter@example.com). Grace (female, living) is invited as grace@example.com. Tia Rosa (unknown status, born 1910), Tito Ben (unknown status, born 1950), Cousin Lito (unknown status, no birth year). Tests fix the clock in 2026.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-04 | Admin invites Peter as peter@example.com | `PUT /people/{id}/invitation` returns 200 with status `invited`; one invitation email reaches peter@example.com | API test; end-to-end test reading the local mail inbox |
| Living people only | Admin opens Lolo Ando, Tia Rosa and Peter | Invite shows on Peter only | Page test |
| No invitation for the deceased | Invitation for Lolo Ando through the API | 422 `invalid_field`; no email; no relative row | Negative API test |
| E01-REQ-05 | Admin invites Mia as GRACE@example.com | 409 `email_in_use` with `details.personId` = Grace; banner "Grace … already uses this email address. Each relative needs their own." | Negative API and page test |
| E01-REQ-06, Saved on failure | Mail sender fails during Peter's invitation | 502 `email_not_sent`; access card reads invited; banner "We couldn't send Peter's invitation email. Try again — the email address is saved." | API test with a failing sender; page test |
| Try again | Tap Try again after the failure, sender working | 200; one email reaches peter@example.com | API and page test |
| Access card | Peter before invitation, after invitation, after his first sign-in | No access; invited, peter@example.com and the date; signed in | Page test |
| AD-15, E01-REQ-03 | Sign-in requests for peter@example.com and stranger@example.com | Both 202 with the same body and the same "check your email" page; an email reaches Peter; no email reaches stranger | API test; end-to-end test reading the mail inbox |
| AD-7, E01-REQ-07, First sign-in | Peter opens the invitation link and taps Sign in | Sign-in link page with one button, then Peter's own profile; `GET /me` gives role `relative` and Peter's person id; access card reads signed in | End-to-end test |
| E01-REQ-28, This is you | Peter opens his own profile | "This is you"; "Born 12 March 1998"; "Lives in 14 Mabini St, Tagbilaran, Philippines" | End-to-end test |
| INV-1, INV-7, Lock line | Peter taps Richard, then Lola Medy | Richard: "Born 1969"; Lola: "Born 1941" and the lock line; both "Lives in Tagbilaran, Philippines"; no street | End-to-end test |
| E01-REQ-29, INV-7 | Peter opens Lolo Ando from Richard's Family card | "Born 3 May 1915", "Died 20 January 1990", "Lived in Loay, Philippines"; no street | End-to-end test |
| E01-REQ-26, E01-REQ-27 | Peter's view of Tito Ben, Cousin Lito, Tia Rosa | Tito Ben and Lito shaped as living; Tia Rosa shaped as deceased | API test at the `record` seam |
| E01-REQ-26 boundary | Unknown status, born 1916; unknown status, born 1915 | 1916 shaped as living; 1915 as deceased | Unit test with a fixed clock |
| AD-3, Living status for the admin | Raw JSON of Peter's view of Lola | `birth` holds only `year` and `about`; `address` holds only `city` and `country`; no `livingStatus`; no null or masked value | API test on the response body |
| E01-REQ-30 | Admin opens Lola | Full birth date, full street address, Living badge | Page test |
| E01-REQ-31 | Peter opens Ana (no address) | No Lives in row and no empty label | Page test |
| Relative's actions and menu | Peter opens any profile and the Menu | No Edit, Invite or Living badge; Menu holds Sign out only | Page test |
| Photos for relatives | Peter opens Richard, who has a photo, with kin photos | Photo and kin thumbnails show from signed links | End-to-end test |
| INV-2 | A Supabase user who is neither admin nor relative calls `GET /me` and `GET /people/{id}`; a call with no token | `not_found` each time | Negative API test |
| Admin calls refused | Peter calls `POST /people`, `PATCH /people/{id}`, `POST /parent-links`, `PUT /people/{id}/invitation`, `GET /people/{id}/access` | `not_found` each time; nothing changed | Negative API test |
| Admin pages refused | Peter opens Add a person and another person's Edit page | Not available page | Page test |
| Same address, any case | Invite Grace again as " Grace@Example.com " | Treated as Grace's address: no second relative row | API test |
| Same address resends | Admin invites signed-in Peter again as peter@example.com | 200; one more email to Peter; access card still reads signed in | API test |
| New address replaces the old | Admin invites signed-in Peter as peter.new@example.com | 200 with status `invited`; a sign-in request for peter@example.com sends no email; Peter's old session gets `not_found`; peter.new@example.com signs in and lands on Peter's profile | API and end-to-end test |
| The admin may invite herself, Admin stays admin | Admin invites her own person record with the admin email address, then signs in again | 200; Invite shows on her profile; `GET /me` still gives role `admin` | API test |
| Lock line | Peter opens Ana, whose birth is recorded as the year 1972 only | "Born 1972" and the lock line | Page test |

Verify: On the local stack, Tita Marie invites Peter from his profile. Peter opens the email in the local mail inbox, taps Sign in and lands on his own profile with "This is you", "Born 12 March 1998" and his street. He taps his father Richard, then Lola Medy, and sees "Born 1941", the lock line and "Lives in Tagbilaran, Philippines". He taps Lolo Ando and sees both full dates and "Lived in Loay, Philippines". A sign-in request for stranger@example.com shows the same reply and no email arrives.

## References

- parent — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/epic-family-record.md, sections Invariants, Requirements (Admin and access, Privacy), Notes (E01-OQ-5)
- prd — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, sections Journeys and flows (E01-UJ-2), Rules edge cases and failure modes, Seams (Supabase sign-in and the Gmail sender)
- architecture — _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, AD-2, AD-3, AD-7, AD-12; Structural seed and operations (Email, Before release)
- architecture — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, Story seam contracts (the person shape, the viewer, errors), Data schema and migrations (relative), Component and state flows, AD-15, AD-16, AD-18
- contract — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, `/sign-in-requests`, `/me`, `/people/{id}`, `/people/{id}/invitation`, `GET /people/{id}/access`, `Person`, `Access`; canonical in `api/openapi.yaml`
- ux — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, sections Foundation (viewers), Information Architecture (Sign in, Sign-in link page, Profile, Invite and access, Not available), Voice and Tone, Component Patterns (Profile header, About list, Refusal banner), State Patterns (Invite and access, Sign in), Key Flows (Flow 2)
- design — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md; _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/mockups/key-screens-v3.html (Relative viewer, Invite screens)
- decision-record — _bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md, BP-1 to BP-8 and Recipe: add an endpoint

## Notes

- Risk is high: a mistake here shows a living relative's birth date or street to the family. The user decides.
- High-risk check beyond the criteria: a privacy test reads the raw API response for every viewer type (admin, Peter on himself, Peter on others, a signed-in stranger, no token) for every test person, and fails if a withheld field appears (spine, Structural seed and operations, Before release).
- Person step: set up the Gmail account and app password as Supabase Auth's custom sender (AD-7); point the invitation and sign-in email templates at the sign-in link page; keep public sign-ups off (AD-15); then invite a real test address and open the email on a phone. On that phone, Peter's profile header appears within 4 s (INV-4); S5 measures it properly.
- Flow 2 in EXPERIENCE.md reaches Lola and Lolo Ando through search, which S4 builds; in this story Peter reaches them through the Family card.
- Decision: 2026-12-24 — (owner) An invitation for a person who counts as deceased returns `invalid_field` (HTTP 422) with `details.field` = `id`; S3 adds it to `api/openapi.yaml`.
- Decision: 2026-12-24 — (owner) The access card in this story shows no "last opened" date; S5 adds it with the open events.
- Decision: 2026-12-24 — (owner) The admin may invite her own person record, with her own email address or another; her sign-in still makes her the admin, and S5's measures already leave the admin out (AD-22).
- Decision: 2026-12-24 — (owner) Inviting an invited or signed-in relative with a different email address replaces the saved address and sets the status back to invited; the old address gets no links and its session ends. The same address resends the invitation.
- Decision: 2026-12-24 — (owner) The lock line shows for every living person with a birth year, so it never reveals whether a full birth date is recorded.
