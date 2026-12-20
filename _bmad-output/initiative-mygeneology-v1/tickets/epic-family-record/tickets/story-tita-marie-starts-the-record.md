---
id: 1
type: story
title: "Tita Marie starts the record"
parent: epic-family-record
covers: [E01-REQ-01, E01-REQ-02, E01-REQ-09, E01-REQ-10, E01-REQ-11, E01-REQ-12, E01-REQ-13, E01-REQ-14, E01-REQ-15, E01-REQ-32, E01-REQ-43]
okrs: [OKR-1]
invariants: [INV-2]
context: [_bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md, _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/mockups/key-screens-v3.html, docs/coding-standards.md, AGENTS.md]
after: []
refined: true
hitl: true
risk: medium
tracker_id: "2"
remote: "https://github.com/danswater/mygeneology_1/issues/2"
tracker_status: backlog
---

# Tita Marie starts the record

## Description

Tita Marie signs in with the admin email, becomes the admin, and builds the first people of the record: herself, Lola with a guessed birth year, Richard with a full date, each with a photo. This story also lays the code layout from the architecture's structural seed, makes the epic's contract.yaml the API description (AD-13), and carries DESIGN.md's tokens into the styling setup, so every later story builds on it. It also sets up the lint, secret-scan and CI checks that enforce `docs/coding-standards.md`, and the web logger.

A person does part of the work: creates the Supabase project in Singapore with public sign-ups and the Data API off, and sets the admin email address and keys in the local environment (see Notes).

## Requirements

**Sign-in and the admin**

- **E01-REQ-01 — Admin email only:** WHILE no admin exists, MyGeneology shall accept sign-in only from the admin email address set at deployment.
- **AD-15 — No link for other addresses:** IF an address is neither the admin email nor an invited or active relative, THEN the Go API shall send no sign-in link.
- **AD-15 — Same reply:** WHEN anyone asks for a sign-in link, MyGeneology shall show the same "check your email" reply.
- **E01-REQ-02 — First sign-in makes the admin:** WHEN the admin email address signs in for the first time, MyGeneology shall make that person the admin.
- **INV-2 — Signed-out visitor:** IF a visitor is not signed in, THEN MyGeneology shall show the Sign in page in place of any person's record.
- **Design — Add yourself first:** WHILE the admin has no own person record, MyGeneology shall open the "Add yourself first" prompt after sign-in.
- **Design — Admin lands on her profile:** WHEN the admin signs in after linking her own person record, MyGeneology shall open that profile.

**People**

- **E01-REQ-09 — Profile fields:** MyGeneology shall let the admin record first name, middle name, last name, nickname, sex, birth date, death date, photo, address and living status.
- **E01-REQ-43 — Sex values:** MyGeneology shall record sex as male, female or unknown, with unknown when the admin enters none.
- **Contract — First name needed:** IF the first name is empty, THEN MyGeneology shall refuse the save and name the missing field.
- **E01-REQ-10 — Partial dates:** MyGeneology shall accept a birth or death date as a year, a year and month, or a full date, each optionally marked "about".
- **E01-REQ-11 — Death date sets deceased:** WHEN the admin enters a death date, MyGeneology shall set the person's living status to deceased.
- **E01-REQ-12 — Death before birth:** IF a death date is before the birth date, THEN MyGeneology shall refuse the save and name the conflict.
- **E01-REQ-13 — Possible duplicate:** IF a new person's name and birth year match an existing person, THEN MyGeneology shall warn the admin and name the match.
- **AD-17 — Add anyway:** WHEN the admin chooses to keep adding after a duplicate warning, MyGeneology shall save the person.
- **E01-REQ-15 — Edit a person:** MyGeneology shall let the admin change every field of a person.
- **Design — Open after adding:** WHEN the admin adds a person, MyGeneology shall open the new person's profile.

**Photos**

- **E01-REQ-14 — Photo limits:** IF a photo is not JPEG, PNG or HEIC, or is over 20 MB, THEN MyGeneology shall refuse the photo and state the reason.
- **AD-18 — Type by content:** MyGeneology shall judge a photo's type by the file's content, not its name.
- **AD-18 — Metadata removed:** WHEN the admin saves a photo, the Go API shall remove all its metadata, including location, before storing it.
- **AD-18 — Two sizes only:** The Go API shall store each photo as a 1200 px and a 240 px JPEG on the long edge, never the original.
- **AD-18 — Signed links:** The Go API shall return each photo as a signed link that expires after 1 hour.
- **AD-18 — Upright:** MyGeneology shall show each photo in the rotation the camera recorded.

**Failure and data paths**

- **E01-REQ-32 — Offline page:** IF the database is unavailable, THEN MyGeneology shall show every viewer an offline page without error details.
- **AD-2 — Family data through the API:** The web service shall read and write family data only through the Go API.

**Coding standards checks**

- **Standards — Web lint:** The web lint shall fail on `console` calls, `../` imports, enums, JSX prop spreading, naming-convention breaks and StyleX compiler errors.
- **Standards — Go lint:** The Go lint shall run gofmt, goimports, errcheck, govet, staticcheck, gosec and errorlint, and refuse `fmt.Println` and `log`.
- **Standards — Secret scan:** WHEN a commit is made or a pull request is opened, gitleaks shall scan the changes and fail on any secret.
- **Standards — Pull request checks:** WHEN a pull request opens, CI shall run both lints, gitleaks, type generation and the tests, failing on any error.
- **Standards — Web logger:** The web service shall log through `web/lib/logger`, writing ids and error codes only.

## Invariants & Boundaries

- Binding invariants: `INV-2` (invite-only access). `INV-1`, `INV-4` and `INV-7` bind by inheritance; with no relatives yet, S3 proves privacy shaping and S5 measures load time.
- Must not change: the architecture's AD-1, AD-2, AD-5, AD-12 and AD-13; the Supabase project keeps public sign-ups off and row level security on with no public policies.
- Out of this story: invitations and relatives' sign-in (S3), relationships and the Family card (S2), how relatives see a profile and the empty-field rule (S3), search, hide and restore (S4), analytics, the live site and backups (S5).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01, AD-15 | No admin yet; another address asks to sign in | Same "check your email" reply; no email arrives | Automated API test, mail inbox check |
| E01-REQ-02 | Admin email asks, opens the link, taps "Sign in" | `GET /me` returns role admin; one admin row exists | End-to-end test |
| INV-2 | Signed out; open a profile address | Sign in page; the API returns no person data | End-to-end and API test |
| Design — Add yourself first | Admin signs in with no own person | The prompt shows; after she adds and links herself, the next sign-in opens her profile | End-to-end test |
| E01-REQ-09, E01-REQ-43 | Add Lola: every field filled except sex | Saved; the new profile opens; it shows each field; sex reads unknown | End-to-end test |
| E01-REQ-10 | Birth: 1941 with "about"; then 1941-03; then 1941-03-12 | Stored as year, month, day apart, never a false 1 January; shown "about 1941", "March 1941", "12 March 1941" | Unit test of the shared date type; page check |
| E01-REQ-11 | Status living; add death year 2020 | Status saved as deceased | API test |
| E01-REQ-12 | Birth 1950, death 1940 | 422 `death_before_birth`; refusal banner reads "The death date is before the birth date. Check both dates."; both date fields outlined; nothing saved | Negative API and page test |
| Contract | Empty first name | 422 `invalid_field` with `details.field` naming the first name; nothing saved | Negative API test |
| E01-REQ-13, AD-17 | Add a second Richard Santos born 1969 | 409 `possible_duplicate` naming the first; warning banner links to him; repeat with keep adding saves | API and end-to-end test |
| E01-REQ-14 | 21 MB JPEG; a GIF; a JPEG renamed `.png` passes as JPEG | Refused with the size reason; refused with the type reason; accepted | Negative API test |
| AD-18 | Upload a HEIC phone photo with GPS and rotation | Two JPEGs in storage at 1200 px and 240 px on the long edge; no metadata; upright; no original stored | Inspect stored files |
| E01-REQ-15 | Change every field of Richard | Each change shows on his profile | End-to-end test |
| E01-REQ-32 | Database stopped | Offline page with Try again; no error text, stack or code | Manual check with the database stopped |
| Setup (AD-13) | After the build | Folders match the architecture's structural seed; `api/openapi.yaml` equals contract.yaml plus S1's additions; Go and TypeScript type generation runs clean; the tokens file holds every DESIGN.md colour with its dark value | Inspect the repository; run type generation |
| AD-18 — Signed links | Open a profile with a photo; reuse its link after 1 hour | Photo shows; the old link no longer loads | Manual or API test |
| Standards — Lint | Add a `console.log`, a `../` import and an `enum` to a web file, and `fmt.Println` to a Go file | Each lint fails and names the line; removing them passes | Run both lints |
| Standards — Secret scan | Commit an invented Supabase service key on a scratch branch | The pre-commit hook refuses the commit; the CI check fails when the hook is skipped | Run the hook; open a test pull request |
| Standards — Pull request checks | Open a pull request | Checks run both lints, gitleaks, type generation and the tests | Inspect the pull request's checks |
| AD-2 | Inspect browser network traffic on every screen | No request to Supabase except the sign-in link check and signed photo links from `person-photos` | Manual check in the browser tools |

Verify: Tita Marie's email signs in on a phone and becomes the admin, while another address gets the same reply and no email. She adds herself, then Lola born "about 1941", sex female, with an iPhone photo, and sees Lola's profile with the photo upright.

## References

- parent — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/epic-family-record.md, sections Requirements (Admin and access, People, Privacy), Notes
- prd — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/prd-epic-family-record/prd-epic-family-record.md, sections Journeys and flows (E01-UJ-1), Rules edge cases and failure modes
- ux — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/EXPERIENCE.md, sections Key Flows (Flow 1), Information Architecture (Sign in, Check your email, Sign-in link page, Profile, Add or edit person, Offline page, Not available), Component Patterns, State Patterns, Voice and Tone, Accessibility Floor
- design — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/DESIGN.md; _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/ux-epic-family-record/mockups/key-screens-v3.html
- architecture — _bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md, AD-1, AD-2, AD-5, AD-7, AD-12, AD-13, Consistency conventions, Stack, Structural seed and operations
- architecture — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/arch-epic-family-record.md, Codebase grounding, Story seam contracts, Data schema and migrations (person, app_admin), Component and state flows (sign-in), AD-15, AD-17, AD-18, Stack
- standards — docs/coding-standards.md; AGENTS.md
- contract — _bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/arch-epic-family-record/contract.yaml, `/sign-in-requests`, `/me`, `/me/person`, `POST /people`, `/people/{id}`, `/people/{id}/photo`

## Notes

- Person steps: create the Supabase project in Singapore; turn public sign-ups and the Data API off; keep row level security on; create the private `person-photos` bucket; put the admin email address and the Supabase keys in the local environment. Supabase's built-in sender (2 emails an hour) is enough for this story; S3 sets up the Gmail sender (AD-7).
- Decision: 2026-12-20 — (owner) E01-REQ-12 compares only the parts both dates have, so birth "1941" and death "March 1941" pass; "about" does not exempt a date from the check.
- Decision: 2026-12-20 — (owner) E01-REQ-13 matches first name, last name and birth year, ignoring case and accents; a person without a birth year is not matched.
- Decision: 2026-12-20 — (owner) A missing or invalid field returns the new error `invalid_field`, HTTP 422, with `details.field` naming the field; S1 adds it to `api/openapi.yaml`, and later stories reuse it.
- Decision: 2026-12-20 — (owner) S1 sets up ESLint, golangci-lint, gitleaks (pre-commit hook and CI) and the web logger, enforcing `docs/coding-standards.md`; once the checks are live, a project-context refresh replaces AGENTS.md's to-do commands with the real ones.
