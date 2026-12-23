---
id: 4
type: story
title: "Find anyone, fix anything"
parent: epic-family-record
covers: [E01-REQ-08, E01-REQ-22, E01-REQ-23, E01-REQ-24, E01-REQ-25, E01-REQ-40, E01-REQ-41, E01-REQ-42]
okrs: []
invariants: [INV-1, INV-2, INV-4, INV-7]
context: [_bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/mockups/key-screens-v3.html, _bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md]
after: [3]
refined: true
hitl: false
risk: high
tracker_id: "5"
remote: "https://github.com/danswater/mygeneology_1/issues/5"
tracker_status: backlog
---

# Find anyone, fix anything

## Description

Every viewer can now find a person by name, and the admin can fix mistakes: hide a person, restore them, and remove a relative's access. After this story Flow 2 and Flow 3 in the epic UX design work end to end.

**Search.** The Search tab and the top-bar search icon open a search page for the admin and for relatives. Names match on any part of the first, middle or last name or the nickname, ignoring case and accents. Hidden people never appear. Until now only the admin could search, for the family picker.

**Hide and restore.** On any profile the admin taps Hide and confirms. The person and their family links vanish from every profile, from search and from the family picker, for everyone, the admin included. Nothing is erased. Menu › Hidden people lists hidden people and restores them with their links. Hiding a relative ends their access, and restoring them does not give it back.

**Remove access.** On Invite and access the admin removes a relative's access and confirms. That relative's next request is refused, they are signed out everywhere, and the profile stays. A new invitation gives access again.

## Requirements

**Search**

- **E01-REQ-40 — Search by name:** WHEN a viewer searches a name, MyGeneology shall list shown people whose first, middle or last name or nickname matches.
- **Contract — Any viewer searches:** The Go API shall answer `GET /people?name=` for the admin and for every invited or signed-in relative.
- **Contract — Part of a name:** The Go API shall match a search against any part of each name, ignoring letter case.
- **Arch — Accents ignored:** The Go API shall match a search letter for letter whatever the accents, so "Pena" finds "Peña".
- **Contract — Two letters:** IF a search has fewer than two letters after trimming spaces, THEN the Go API shall return no people.
- **Contract — Twenty at most:** The Go API shall return at most 20 people for one search.
- **AD-19 — Hidden not found:** The Go API shall leave hidden people out of every search, for every viewer.
- **E01-REQ-41 — Search results:** MyGeneology shall show each search result with the person's name and birth year, linked to that person's profile.
- **Design — Nickname in row:** MyGeneology shall show the nickname after the full name on each search row that has one.
- **Design — Birth year in row:** MyGeneology shall show "Born [year]" below the name on each search row that has a birth year.
- **Design — As you type:** WHEN the viewer types a second letter, MyGeneology shall show the results for the name typed so far.
- **E01-REQ-42 — No match:** IF a search matches no shown person, THEN MyGeneology shall say that nobody matches the name.
- **Design — Nickname hint:** IF a search matches no shown person, THEN MyGeneology shall suggest trying a nickname.
- **Design — Search entry points:** MyGeneology shall open the search page from the Search tab and from the top-bar search icon.

**Hide**

- **E01-REQ-22 — Delete hides:** WHEN the admin deletes a person, MyGeneology shall hide that person and their relationships from every view except the admin's hidden list.
- **Design — Confirm before hiding:** WHEN the admin taps Hide on a profile, MyGeneology shall ask "Hide [name] from the family record? [He/She/They] and [his/her/their] family links disappear for everyone. You can restore [him/her/them] from Hidden people." with Cancel and Hide.
- **Design — Undo:** WHEN the admin confirms Hide, MyGeneology shall return to the previous screen with a "[name] is hidden. Undo" note for 8 seconds.
- **Design — Undo restores:** WHEN the admin taps Undo, MyGeneology shall restore the person.
- **AD-19 — Kept, not erased:** WHEN the admin hides a person, the Go API shall keep the person's fields, photo and family links.
- **AD-19 — Gone from profiles:** WHILE a person is hidden, the Go API shall leave that person out of every other person's Family card.
- **AD-19 — Gone from the picker:** WHILE a person is hidden, the Go API shall leave that person out of the admin's family picker.
- **Decision — Hidden page:** WHILE a person is hidden, the Go API shall answer `not_found` to every viewer who asks for that person's profile, the admin included.
- **Decision — Siblings stay siblings:** WHILE a parent is hidden, the Go API shall keep listing that parent's children as each other's siblings, with the same full, half or step label.
- **Decision — The admin may hide herself:** MyGeneology shall let the admin hide her own person record.
- **Decision — Admin stays admin:** WHILE the admin's own person record is hidden, the Go API shall treat her sign-in as the admin.
- **E01-REQ-23 — Delete ends access:** WHEN the admin deletes a person who is a relative, MyGeneology shall end that relative's access.
- **Decision — Hidden matches warn:** IF a new person's name and birth year match a hidden person, THEN the Go API shall answer `possible_duplicate` naming that hidden person.
- **Contract — Hidden flag on a match:** The Go API shall mark each hidden person in `possible_duplicate` `details.matches` as hidden.
- **Decision — Hidden matches marked:** WHEN a possible duplicate is hidden, MyGeneology shall mark that match as hidden in the warning.

**Hidden people and restore**

- **Design — Hidden people page:** MyGeneology shall list every hidden person, with name and birth year, on Menu › Hidden people for the admin.
- **Design — Nobody hidden:** IF nobody is hidden, THEN MyGeneology shall show "Nobody is hidden" with what hiding does.
- **E01-REQ-24 — Restore:** WHEN the admin restores a hidden person, MyGeneology shall show that person and their relationships again.
- **E01-REQ-25 — Restore needs a new invitation:** IF a restored person was a relative, THEN MyGeneology shall refuse that person's sign-in until the admin invites them again.
- **Design — Restored relative's reply:** WHEN a restored relative who has no new invitation asks for a sign-in link, MyGeneology shall show the same "check your email" reply as for any address and send no email.
- **AD-16 — Admin only:** IF a relative calls `POST /people/{id}/hide`, `POST /people/{id}/restore` or `GET /hidden-people`, THEN the Go API shall answer `not_found`.

**Remove access**

- **E01-REQ-08 — Remove access:** WHEN the admin removes a relative's access, MyGeneology shall refuse that relative's next request for any profile.
- **Design — Confirm before removing:** WHEN the admin taps Remove access, MyGeneology shall ask "Remove [name]'s access? [He/She/They] won't be able to open MyGeneology. [His/Her/Their] profile stays." with Cancel and Remove.
- **Design — Pronouns by sex:** MyGeneology shall choose he, she or they in confirm sheets from the person's sex, with they when sex is unknown.
- **Design — Removed access card:** WHILE a relative's access is removed, MyGeneology shall show on the access card "[name] can't sign in. Invite again to give access."
- **AD-16 — Signed out everywhere:** WHEN the admin removes a relative's access, the Go API shall ask Supabase Auth to end that relative's sessions.
- **Design — Removed relative's next visit:** WHEN a removed relative opens any page, MyGeneology shall show the Not available page.
- **Design — Signed out on refusal:** WHEN a removed relative reaches the Not available page, MyGeneology shall sign that relative out.
- **Arch — Invite again:** WHEN the admin invites a removed relative, with the same email address or another, the Go API shall set that relative's status to invited.
- **Arch — Fresh sign-in after re-invite:** WHEN a removed relative is invited again, the Go API shall require a new sign-in link before that relative's next request succeeds.
- **AD-16 — Admin only:** IF a relative calls `DELETE /people/{id}/access`, THEN the Go API shall answer `not_found`.

## Invariants & Boundaries

- Binding invariants: `INV-1` (living-person privacy), `INV-2` (invite-only access), `INV-4` (load floor), `INV-7` (address privacy), all by inheritance. Search results show only the birth year, which INV-1 allows, and no address.
- Must not change: the person shape and its privacy shaping from S3; the 202 reply to every sign-in request; invitations to invited and signed-in relatives; the Family card's groups, order and labels for shown people; the error shape.
- Out of this story: the analytics page, open events and the people count without hidden people (S5); the tree and walking up the line (Family tree epic); a person erased for good (not planned).

## Verification

Test family, as in S3: Lolo Ando (first name Fernando, last name Reyes, nickname Lolo Ando, deceased, born 1915) and Lola Medy (first name Remedios, middle name Cruz, last name Reyes, nickname Lola Medy, living, born 1941) are Richard's biological parents. Richard Reyes (male, living, born 1969) and Ana (born 1972) are Peter's and Mia's biological parents. Peter (born 1998) is a signed-in relative, peter@example.com; Grace (living) is invited, grace@example.com. Added for S4: Tita Luz Peña (living, born 1960), and a duplicate Richard Reyes (born 1969) linked as Ana's former husband. Tests fix the clock in 2026.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-40, Any viewer searches | Peter searches "Lola" | 200; Lola Medy listed | API test; end-to-end test |
| Part of a name | Admin searches "reme", "CRUZ", "medy" | Lola Medy listed each time | API test |
| Accents ignored | Peter searches "Pena" | Tita Luz Peña listed | API test |
| Two letters | Search "L" and "  L " | 200 with an empty list | API test |
| Twenty at most | 25 people named Santos; search "Santos" | 20 people | API test |
| E01-REQ-41, Search row | Peter searches "Lola" | Row reads "Remedios Cruz Reyes · Lola Medy", "Born 1941"; tapping it opens Lola's profile | End-to-end test |
| As you type | Peter types "L", then "Lo" | No results after "L"; results after "Lo" | Page test |
| E01-REQ-42, Nickname hint | Peter searches "Lolo Pepe" | "Nobody matches "Lolo Pepe"" and the nickname hint | Page test |
| Search entry points | Peter taps the Search tab; then the top-bar search icon | Search page opens each time; the Search tab is no longer greyed out | Page test |
| Confirm before hiding, Pronouns by sex, Undo | Admin taps Hide on the duplicate Richard and confirms | Sheet "Hide Richard Reyes from the family record? He and his family links disappear for everyone. …"; back to the previous screen with "Richard Reyes is hidden. Undo" | End-to-end test |
| Undo restores | Admin taps Undo within 8 seconds | Duplicate Richard shown again in search and on Ana's Family card | Page test |
| E01-REQ-22, AD-19 | Duplicate Richard hidden; admin and Peter search "Richard" and open Ana | One Richard in search; Ana's Family card has no former husband; the family picker has one Richard | API test; end-to-end test |
| Hidden page | Admin and Peter call `GET /people/{duplicate id}` and open its page | 404 `not_found`; Not available page | Negative API test; page test |
| Kept, not erased | Restore the duplicate after hiding | Same fields, photo and the former-husband link to Ana | API test |
| Siblings stay siblings | Admin hides Richard (the real one) | Peter's Family card still lists Mia as his full sister; no Richard; Ana still shown | API test |
| E01-REQ-23 | Admin hides Peter | `GET /people/{id}/access` reads `removed`; Peter's next `GET /me` is `not_found`; his sessions ended | API test |
| The admin may hide herself, Admin stays admin | Admin hides her own person record | 204; `GET /me` still gives role `admin`; the admin can add a person | API test |
| Hidden matches warn, Hidden flag on a match, Hidden matches marked | Duplicate Richard hidden; admin adds "Richard Reyes" born 1969 | 409 `possible_duplicate`; `details.matches` holds both Richards, only the duplicate flagged hidden; the warning marks him as hidden | API test; page test |
| Hidden people page | Admin opens Menu › Hidden people with the duplicate hidden; then with nobody hidden | Row "Richard Reyes", "Born 1969", Restore; then "Nobody is hidden" and what hiding does | Page test |
| E01-REQ-24 | Admin restores the duplicate Richard | 204; back in search and on Ana's Family card as former husband | API test; end-to-end test |
| E01-REQ-25, Restored relative's reply | Admin hides and restores Peter; Peter asks for a sign-in link | 202, the same reply as any address; no email in the mail inbox; access card reads removed | API test; end-to-end test reading the mail inbox |
| E01-REQ-08, Signed out everywhere | Admin removes Grace's access, then Peter's | 204 each; Supabase Auth asked to end their sessions; Peter's next `GET /people/{id}` is `not_found` | API test with a recording Auth stub |
| Removed relative's next visit, Signed out on refusal | Peter, signed in, is removed and then opens Lola's profile | Not available page; Peter is signed out, and the next page is Sign in | End-to-end test |
| Confirm before removing, Pronouns by sex, Removed access card | Admin taps Remove access on Peter's, then Grace's Invite and access | Sheets "Remove Peter's access? He won't …" and "Remove Grace's access? She won't …"; Peter's card then reads "Peter can't sign in. Invite again to give access." | Page test |
| Invite again, Fresh sign-in after re-invite | Admin invites removed Peter as peter@example.com, then removed Grace as grace.new@example.com | 200 with status `invited` each; Peter's old token stays `not_found`; Peter's new sign-in link lands him on his profile | API and end-to-end test |
| AD-16, Admin only | Peter calls hide, restore, `GET /hidden-people` and `DELETE /people/{id}/access` | `not_found` each time; nothing changed | Negative API test |

Verify: On the local stack, Peter searches "Lola" and opens Lola Medy's profile. Tita Marie searches "Richard", sees two with "Born 1969", hides the duplicate, and he is gone from search and from Ana's Family card. She restores him from Menu › Hidden people and he is back as Ana's former husband. She removes Peter's access; Peter's next tap shows the Not available page and signs him out, and a sign-in request for peter@example.com sends no email.

## References

- parent — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/epic-family-record.md, sections Requirements (Admin and access, Hide and restore, Search), Invariants
- prd — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, sections Journeys and flows (E01-UJ-2, E01-UJ-3), Rules edge cases and failure modes
- architecture — _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, AD-2, AD-3
- architecture — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, Story seam contracts, Data schema and migrations (person `hidden_at`, search with `unaccent`), Component and state flows (relative access states), AD-16, AD-19
- contract — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, `GET /people`, `DELETE /people/{id}/access`, `/people/{id}/hide`, `/people/{id}/restore`, `/hidden-people`, `SearchResult`, `HiddenPerson`, `Access`; canonical in `api/openapi.yaml`
- ux — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, sections Information Architecture (Search, Hide confirmation, Hidden people, Invite and access, Not available), Voice and Tone, Component Patterns (Search row), State Patterns (Search, Hidden people, Sign in, Any), Key Flows (Flow 2, Flow 3)
- design — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md; _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/mockups/key-screens-v3.html
- decision-record — _bmad-output/initiative-mygeneology-v1/decision-record-backend-pattern/decision-record-backend-pattern.md, BP-1 to BP-8 and Recipe: add an endpoint

## Notes

- Risk is high: a mistake here leaks a hidden person to the family, or leaves a removed relative with a working session. The user decides.
- High-risk check beyond the criteria: with one person hidden and one relative removed, a test walks every API call a relative or the admin can make (profile, Family card, search, family picker, `/me`) and fails if the hidden person's id appears anywhere except `GET /hidden-people` and the duplicate warning, or if the removed relative gets anything but `not_found`.
- Story 1.3's build left a follow-up: inviting again with the same address keeps the relative's status, so a removed relative would stay removed. "Invite again" above settles it.
- While the admin's own record is hidden, her Me tab opens the Not available page (Hidden page decision); that is expected, not a bug.
- The builder updates two `api/openapi.yaml` descriptions this story changes, then regenerates (AD-13): `GET /people` (no longer admin only; accents ignored) and `PUT /people/{id}/invitation` (inviting a removed relative sets status invited); and adds the hidden flag to the `possible_duplicate` match shape.
- The Hide sheet text follows EXPERIENCE.md's keyframe, with "for everyone but you" changed to "for everyone" to match the Hidden page decision.
- Flow 3 says "Remove access" sits on a relative's profile › Invite; the access card on Invite and access carries it.
- Decision: 2026-12-24 — (owner) A hidden person's profile answers `not_found` for every viewer, the admin included; she reaches hidden people only through Menu › Hidden people.
- Decision: 2026-12-24 — (owner) Hiding a parent keeps their children listed as each other's siblings. AD-19 says every link that touches a hidden person is left out; this reads the sibling link as not touching the hidden parent. Winston adds this to AD-19 on his next update.
- Decision: 2026-12-24 — (owner) The admin may hide her own person record; she stays the admin.
- Decision: 2026-12-24 — (owner) The possible-duplicate warning also names hidden people and marks them hidden, so the admin can restore instead of adding again. This is a second exception to AD-19 beside the hidden list; Winston adds it on his next update.
