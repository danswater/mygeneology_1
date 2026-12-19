---
name: MyGeneology
description: A calm, private family record. Facebook-familiar layout, Linear-style restraint, sized for relatives aged 15 to 80 on phones.
status: final
scope: Set in the Family record epic; the Family tree and Contribute by link epics inherit it. Promote to an initiative design system when a second epic needs a change.
updated: "2026-12-19"
colors:
  surface: '#F7F7F8'
  card: '#FFFFFF'
  ink: '#16171A'
  ink-muted: '#5C5F66'
  hairline: '#E4E5E9'
  hover: '#EFEFF2'
  cover: '#EDEEF1'
  primary: '#4A55C9'
  on-primary: '#FFFFFF'
  primary-soft: '#EEEFFB'
  danger: '#C42B1C'
  danger-soft: '#FCEDEB'
  warn: '#8A5A00'
  warn-soft: '#FFF5DE'
  surface-dark: '#0F1012'
  card-dark: '#17181B'
  ink-dark: '#EDEEF0'
  ink-muted-dark: '#9A9DA6'
  hairline-dark: '#2A2C31'
  hover-dark: '#202227'
  cover-dark: '#1D1F23'
  primary-dark: '#8C95F0'
  on-primary-dark: '#16171A'
  primary-soft-dark: '#23264A'
  danger-dark: '#FF8A7A'
  danger-soft-dark: '#3A1B18'
  warn-dark: '#F2C46B'
  warn-soft-dark: '#3A2E12'
typography:
  family: { fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', letterSpacing: '-0.01em', note: 'phone system font; no web font download' }
  body: { fontSize: 17px, lineHeight: 1.45, fontWeight: 400 }
  small: { fontSize: 15px, lineHeight: 1.4 }
  caption: { fontSize: 13px, lineHeight: 1.4 }
  name: { fontSize: 24px, lineHeight: 1.2, fontWeight: 650, letterSpacing: '-0.02em' }
  label: { fontSize: 13px, fontWeight: 600, letterSpacing: '0.06em', note: 'UPPERCASE section labels' }
  number: { fontSize: 28px, fontWeight: 600, note: 'tabular figures' }
rounded:
  sm: 8px
  md: 10px
  full: 9999px
spacing:
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '5': 24px
  touch: 44px
components:
  button-primary: { background: '{colors.primary}', color: '{colors.on-primary}', rounded: '{rounded.sm}', minHeight: '{spacing.touch}', fontWeight: 600 }
  button-secondary: { background: '{colors.card}', color: '{colors.ink}', border: '1px {colors.hairline}', rounded: '{rounded.sm}', minHeight: '{spacing.touch}' }
  button-danger: { background: '{colors.danger-soft}', color: '{colors.danger}', rounded: '{rounded.sm}', minHeight: '{spacing.touch}' }
  card: { background: '{colors.card}', border: '1px {colors.hairline}', rounded: '{rounded.md}', padding: '{spacing.4}', margin: '{spacing.3}' }
  avatar-profile: { size: 96px, rounded: '{rounded.full}', ring: '4px {colors.card}' }
  avatar-row: { size: 48px, rounded: '{rounded.full}' }
  kin-tile: { photoRadius: '{rounded.md}', columns: 3, gap: '{spacing.3}' }
  input: { minHeight: '{spacing.touch}', border: '1px {colors.hairline}', rounded: '{rounded.sm}', fontSize: '{typography.body.fontSize}' }
  tab-bar: { height: 56px, active: '{colors.primary}', indicator: '3px top bar' }
---

## Brand & Style

MyGeneology is a family's private record, not a feed. The layout borrows Facebook's habits that relatives already know: a round photo over a cover band, an About list, a photo grid of family, search at the top, tabs at the bottom. The finish borrows Linear's restraint: quiet grey surfaces, hairline borders, one accent, crisp type. It never copies Facebook's blue or Linear's density. Key screens: [key-screens-v3.html](mockups/key-screens-v3.html).

## Colors

- `{colors.primary}` indigo marks one thing per screen: the main button, the logo mark, the active tab, progress bars. It is never used for body text blocks or decoration.
- `{colors.ink-muted}` carries hints, locks and secondary lines. It passes 6.4:1 on cards and 6.0:1 on the surface.
- `{colors.danger}` is for refusals and the hide or remove-access buttons only. `{colors.warn}` is for warnings the admin may override: a possible duplicate, a parent younger than 12.
- Dark mode follows the phone's setting. Each colour has a `-dark` partner. In dark mode the primary button uses `{colors.on-primary-dark}` (dark text): white text on `{colors.primary-dark}` fails at 2.7:1.
- Measured contrast (light / dark): primary button 6.1 / 6.6, ink 17.9 / 15.3, muted 6.4 / 6.6, danger 5.0 / 6.8, warn 5.5 / 8.2.

## Typography

The phone's own system font, `{typography.family.fontFamily}`. No web font is downloaded, to protect the 4 s load floor (INV-4). Body text is `{typography.body.fontSize}` and never smaller than `{typography.caption.fontSize}`. Names use `{typography.name}`. Section labels (ABOUT, FAMILY, PARENTS) use `{typography.label}` in uppercase muted ink. Numbers on the activity page use `{typography.number}` with tabular figures.

## Layout & Spacing

Phone first, one column, 390 px reference width. Cards sit `{spacing.3}` from the screen edge with `{spacing.4}` padding. Every tappable thing is at least `{spacing.touch}` tall. On screens wider than 600 px, the column stays at most 600 px wide, centred. No separate desktop layout in this epic.

## Elevation & Depth

Flat. Hairline borders (`{colors.hairline}`) separate cards; there are no shadows except the bottom sheet's dimmed backdrop.

## Shapes

`{rounded.sm}` for buttons and inputs, `{rounded.md}` for cards and family photo tiles, `{rounded.full}` for profile photos and initials avatars.

## Components

- **Profile header:** `{colors.cover}` band 96 px tall, `{components.avatar-profile}` overlapping it on the left, then the full name, the nickname in quotes below, the badges, and the action buttons.
- **Initials avatar:** when there is no photo, two initials in white on a colour picked from the person's id. It is the same colour everywhere for that person.
- **Kin tile:** a square photo or initials avatar, the name the family uses (nickname, else first name) in bold, and the relationship label in muted text.
- **Badge:** caption text, hairline border, `{rounded.sm}`. Used for "This is you", "Living" and "Deceased" (admin only for status).
- **Lock line:** a small lock icon and caption text that explains a privacy limit where it applies.
- **Tab bar:** Me, Search, Tree, Menu. The Tree tab is greyed out until the Family tree epic ships.
- **Focus ring:** 3 px `{colors.primary}` outline, 2 px offset, on every focusable element when reached by keyboard or switch control.
- **Bottom sheet:** opens from Menu; one item per row, `52 px` tall.

## Do's and Don'ts

| Do | Don't |
| --- | --- |
| One indigo action per screen | Two primary buttons side by side |
| Explain a hidden detail with a lock line | Show a blank or a "hidden" placeholder in place of a private value |
| Leave out an empty field and its label | Show "Unknown" or "—" in an empty field |
| Hairline borders between cards | Shadows, gradients or Facebook blue |
| 17 px body text | Linear-style 13 px dense lists |
