---
name: MyGeneology — Family record
status: final
updated: "2026-12-19"
sources:
  - ../epic-family-record.md
  - ../prd-epic-family-record/prd-epic-family-record.md
  - DESIGN.md
---

# MyGeneology — Family record experience

Interactive reference: [key-screens-v3.html](mockups/key-screens-v3.html), with a Viewer, Screen, State and Mode switcher. This spine wins on any conflict with the mockup.

## Foundation

Phone-first web app on Next.js, for relatives aged 15 to 80, mostly in the Philippines. No UI library is named; [DESIGN.md](DESIGN.md) holds the look, as tokens any styling tool can carry (the spine pins the tool). Dark mode follows the phone's setting. Every family value a viewer may not see is left out by the API (AD-3); screens never hide a value that arrived.

Two viewers in this epic:

| Viewer | Sees |
| --- | --- |
| Relative | Own profile in full; others shaped by living-person privacy (INV-1) and address privacy (INV-7); search; Menu with Sign out |
| Admin | Every detail of every person (E01-REQ-30); Edit and Hide on every profile, Invite on living people's profiles; Menu with Add a person, Hidden people, Activity, Sign out |

## Information Architecture

| Surface | Reached from | Purpose | Covers |
| --- | --- | --- | --- |
| Sign in | Any address while signed out | Email entry for a sign-in link | E01-REQ-01, E01-REQ-03 |
| Check your email | Sign in, after send | Same reply for every address | E01-REQ-03 |
| Sign-in link page | The emailed link | One "Sign in" button, then the viewer's own profile | E01-REQ-02, E01-REQ-07 |
| Profile | Me tab, a kin tile, a search result | Who the person is, About, Family | E01-REQ-09, E01-REQ-20, E01-REQ-21, E01-REQ-26 to E01-REQ-31 |
| Add or edit person (admin) | Menu › Add a person; Profile › Edit | All profile fields, partial dates, photo | E01-REQ-09 to E01-REQ-15 |
| Link family (admin) | Profile › Edit › Family; empty Family card | Parent link with type; spouse link current or former | E01-REQ-16 to E01-REQ-19 |
| Invite and access (admin) | Profile › Invite | Send an invitation; see access; remove access | E01-REQ-04 to E01-REQ-06, E01-REQ-08 |
| Hide confirmation (admin) | Profile › Hide | Confirm hiding a person | E01-REQ-22, E01-REQ-23 |
| Hidden people (admin) | Menu › Hidden people | List and restore hidden people | E01-REQ-22, E01-REQ-24, E01-REQ-25 |
| Search | Search tab; search icon in the top bar | Find people by name | E01-REQ-40 to E01-REQ-42 |
| Activity (admin) | Menu › Activity | Tree growth, relatives coming back, load time | E01-REQ-33, E01-REQ-34, E01-REQ-36, E01-REQ-38 |
| Offline page | Any request while the database is unavailable | Calm "resting" page with Try again | E01-REQ-32 |
| Not available | A missing person, a forbidden person, Activity for a relative, a removed relative | One page for all of these | E01-REQ-08, E01-REQ-33, INV-2 |

Non-UI requirements: open events (E01-REQ-35), load time events (E01-REQ-37) and ids-only events (E01-REQ-39) are recorded by the app with no screen; story S5 owns them.

Navigation: top bar (logo mark and wordmark, search icon), bottom tab bar (Me, Search, Tree greyed out until the Family tree epic, Menu). Menu opens a bottom sheet. Screens stack one level deep from a profile; the browser back button always works.

## Voice and Tone

Plain, warm, short. Write for a 75-year-old tita reading on a phone. Use the family's words: person, relative, family, hide, restore, invite.

| Do | Don't |
| --- | --- |
| "Born about 1941" | "DOB: c. 1941" |
| "Full birth date is private while living" | "Restricted field" |
| "If this address is invited, a sign-in link is on its way." | "Email not found" |
| "Nobody matches "Lolo Pepe"" | "0 results" |
| "The death date is before the birth date. Check both dates." | "Invalid date range" |
| "Grace Lim already uses this email address. Each relative needs their own." | "Duplicate email" |
| "We couldn't send Peter's invitation email. Try again — the email address is saved." | "SMTP error 550" |
| "MyGeneology is resting. Try again in a few minutes." | "500 Internal Server Error" |
| "Hide Richard from the family record?" | "Delete Richard permanently?" |

No exclamation marks, no emoji, no streaks or nudges.

## Component Patterns

- **Profile header:** cover band, round photo or initials avatar, full name (first, middle, last) as the title, nickname in quotes below it. Relatives see the "This is you" badge on their own profile. The admin sees a Living or Deceased badge. Actions: relatives see "See [first name]'s tree" (disabled until the Family tree epic); the admin sees Edit on every profile and Invite only on living people's profiles.
- **About list:** one row per non-empty value, each with an icon: Born, Died, Lives in / Lived in. A lock line follows when a value is limited: "Full birth date is private while living". The full street address shows only to the admin and to the relative on their own profile (E01-REQ-28, E01-REQ-30).
- **Dates:** shown as written: "about 1941", "March 1941", "12 March 1915". The word "about" comes first when marked (E01-REQ-10).
- **Family card:** groups in the order Parents, Spouses, Siblings, Children; empty groups are left out (E01-REQ-31). Three tiles per row. Each tile opens that person's profile (E01-REQ-21). Relationship labels follow the related person's sex (KIN-1): Father or Mother, Son or Daughter, Brother or Sister, Husband or Wife. Type words come first: "Stepmother", "Adoptive father", "Former wife". IF the sex is Unknown, THEN the label is neutral: Parent, Child, Sibling, Spouse, "Step-parent", "Former spouse" (E01-REQ-16, E01-REQ-17, E01-REQ-20).
- **Partial date input:** three fields in a row: Year (required when any part is known), Month (list, optional), Day (optional), plus an "About — the year is a guess" checkbox. Hint: "Only the year is needed."
- **Sex input:** Male, Female, Unknown; Unknown by default. Hint: "Used for family labels like Mother or Son." (KIN-1, pending E01-REQ-09 update)
- **Living status input:** Living, Deceased, Not sure. Hint: ""Not sure" counts as living unless born more than 110 years ago." Entering a death date switches the status to Deceased (E01-REQ-11).
- **Photo picker:** "Choose a photo" button, hint "JPEG, PNG or HEIC, up to 20 MB". A refused photo shows the reason under the button (E01-REQ-14). A chosen photo shows as a round preview with "Change" and "Remove".
- **Warning banner (admin may continue):** `{colors.warn}` on `{colors.warn-soft}`, names the match or the problem, and offers a link plus "keep adding". Used for possible duplicates (E01-REQ-13) and a parent younger than 12 (E01-REQ-19).
- **Refusal banner:** `{colors.danger}` on `{colors.danger-soft}` above the form, with the bad field outlined. Used for death before birth (E01-REQ-12), own-ancestor links (E01-REQ-18) and an email already held (E01-REQ-05).
- **Search row:** initials avatar or photo, full name, nickname after a dot, "Born [year]" below (E01-REQ-41). Results update as the viewer types, from the second letter.
- **Stat row (Activity):** label, a muted goal line, a large number, a progress bar toward the Passable band.

## State Patterns

| Surface | Loading | Empty | Error | Permission |
| --- | --- | --- | --- | --- |
| Profile | Grey skeleton blocks for header, About and Family | Family: "No family recorded yet." (admin: "No family linked yet." plus "Link family") | Offline page | Forbidden or missing person: Not available page |
| Search | Three skeleton rows | "Nobody matches "[name]"" with a hint to try a nickname (E01-REQ-42) | Offline page | Hidden people never appear for relatives |
| Add or edit | Save button shows "Saving…" and stays disabled | New person: blank form | Refusal banner; warning banner for duplicates and young parents | Relatives never reach this screen |
| Invite and access | "Sending…" on the button | — | "We couldn't send…" banner with Try again (E01-REQ-06); "already uses this email" refusal (E01-REQ-05) | Admin only |
| Hidden people | Skeleton rows | "Nobody is hidden" with what hiding does | Offline page | Admin only |
| Activity | Skeleton stat rows | "No activity yet. Numbers appear once relatives start opening profiles." | Offline page | Relatives get the Not available page (E01-REQ-33) |
| Sign in | "Sending…" on the button | — | The same "check your email" reply for every address (E01-REQ-03) | A restored relative without a new invitation gets the same reply (E01-REQ-25) |
| Any | — | — | Database unavailable: Offline page, no error details (E01-REQ-32) | Removed relative: next request shows the Not available page and signs them out (E01-REQ-08) |

Keyframes, hide a person: K0 profile → K1 confirm sheet "Hide Richard from the family record? He and his family links disappear for everyone but you. You can restore him from Hidden people." with Cancel and Hide → K2 back to the previous screen with a "Richard is hidden. Undo" note for 8 seconds.

Keyframes, remove access: K0 Invite and access → K1 confirm sheet "Remove Peter's access? He won't be able to open MyGeneology. His profile stays." → K2 Access card reads "Peter can't sign in. Invite again to give access."

## Interaction Primitives

- Tap a name or photo anywhere to open that person's profile.
- Forms save only on Save; leaving with changes asks "Leave without saving?"
- Confirm sheets for Hide and Remove access only; everything else is one tap.
- After the admin adds a person, MyGeneology opens the new profile.
- After sign-in, every relative lands on their own profile (E01-REQ-07). The admin lands on her own profile once she has added herself.

## Accessibility Floor

Not a formal WCAG target; these floors hold anyway because many relatives are older:

- Body text 17 px; nothing under 13 px. Text scales with the phone's text-size setting.
- Touch targets at least 44 px.
- Contrast as measured in [DESIGN.md](DESIGN.md#colors), in light and dark mode.
- Every icon-only button has a text label for screen readers; refusal and warning banners are announced.
- Photos carry the person's name as alt text.

## Inspiration and Anti-patterns

- Facebook mobile profile: the layout habits relatives already know. Not its colours, feed, likes or sharing.
- Linear: hairlines, one accent, quiet labels, dark mode. Not its 13 px density or keyboard-first lists.
- Anti-pattern: a placeholder like "••••" for a private value. A private value is left out and the lock line explains.

## Key Flows

### Flow 1 — Tita Marie starts the family record (E01-UJ-1)

1. Tita Marie opens MyGeneology and enters the admin email; she gets the "check your email" reply (E01-REQ-01).
2. She taps the emailed link, then "Sign in", and becomes the admin (E01-REQ-02). With no person record yet, she lands on a prompt: "Add yourself first, then your family."
3. Menu › Add a person: she adds herself, then Lola with Year 1941 and "About" ticked (E01-REQ-10), then Richard with a full date.
4. Adding a second Richard Santos born 1969 shows the duplicate warning; she opens the first one instead (E01-REQ-13).
5. On Richard's profile › Edit › Family she links Richard as biological child of Lola's first cousin and adds a former and a current spouse (E01-REQ-16, E01-REQ-17).
6. Climax: Richard's profile lists parents, spouses and children; each tile opens that person (E01-REQ-20, E01-REQ-21).
- Failure: a link that makes Richard his own ancestor is refused with the reason (E01-REQ-18).

### Flow 2 — Peter sees who his family is (E01-UJ-2)

1. On Peter's profile Tita Marie taps Invite, enters his email and sends (E01-REQ-04).
2. Peter opens the email on his phone, taps the link, then "Sign in", and lands on his own profile with "This is you", his full birth date and street (E01-REQ-07, E01-REQ-28).
3. He searches "Lola" and opens Remedios Cruz Reyes: "Born about 1941", "Lives in Tagbilaran, Philippines", and the lock line (INV-1, INV-7).
4. Climax: he searches "Ando" and opens Lolo Ando: full birth and death dates, "Lived in Loay, Philippines" (E01-REQ-29, INV-7).
- Failure: the invitation email fails; Tita Marie sees the banner and taps Try again (E01-REQ-06).

### Flow 3 — Tita Marie fixes a mistake (E01-UJ-3)

1. She searches "Richard" and sees two results with the same birth year.
2. She edits the right Richard's nickname and saves (E01-REQ-15).
3. On the duplicate she taps Hide and confirms; he disappears from every profile and from search (E01-REQ-22).
4. A week later, Menu › Hidden people › Restore; he shows again with his family links (E01-REQ-24).
5. Climax: on a relative's profile › Invite › Remove access, she confirms; his next visit shows the Not available page (E01-REQ-08).
- Failure: a restored person who was a relative tries to sign in and gets the "check your email" reply with no email, until Tita Marie invites them again (E01-REQ-25).

### Flow 4 — Tita Marie sees whether the family uses the app (E01-UJ-4)

1. Tita Marie opens Menu › Activity.
2. Climax: she reads people in the record, relatives who came back this month, and the phone load time for 3 in 4 opens, each against its goal (E01-REQ-34, E01-REQ-36, E01-REQ-38).
- Failure: Peter opens the Activity address and gets the Not available page (E01-REQ-33).
