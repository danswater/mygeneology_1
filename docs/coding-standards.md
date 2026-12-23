# MyGeneology coding standards

Consistent code is easier to read, review and change. Learn these rules once and apply them everywhere; use this page as the reference in code reviews.

Project-wide rules (privacy, secrets, migrations, generated types, the API error shape) live in [`AGENTS.md`](../AGENTS.md). The full conventions table is in the [architecture spine](../_bmad-output/initiative-mygeneology-v1/arch-spine-mygeneology-v1/arch-spine-mygeneology-v1.md#consistency-conventions). Where a rule here can be checked by a linter, the linter is the source of truth once it is set up in story S1.

Examples use invented names only.

---

## Web (Next.js, TypeScript, React)

### Casing

- **PascalCase** for React components, TypeScript types and classes: `PersonPage`, `KinTile`.
- **camelCase** for variables and functions: `birthDate`, `loadPerson`.
- **SCREAMING_SNAKE_CASE** for constants: `MAX_PHOTO_BYTES`, `PAGE_SIZE`.
- JSON fields from the API are camelCase; database columns are snake_case and never reach the web code.

### Folder structure

Code is grouped by feature, not by type. Keep things close to where they are used: if something is not meant to be shared, it does not live at the root.

```text
web/
├── app/                      Next.js routes: a thin layer only
│   ├── people/[id]/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── layout.tsx
│   ├── page.tsx
│   └── tokens.stylex.ts      design tokens (one file)
├── components/               shared components used by several features
│   └── PageShell/
│       ├── index.tsx
│       └── index.test.tsx
├── lib/                      integrations used everywhere
│   ├── api/                  generated API types and the API client
│   ├── supabase/             sign-in only
│   └── logger/
├── modules/                  features
│   └── person/
│       ├── components/
│       │   └── PersonPage/
│       │       ├── index.tsx
│       │       └── usePerson.ts
│       ├── services/         business logic
│       │   └── index.ts
│       └── index.ts          what the feature exposes
└── utils/                    shared helpers
    ├── formatPartialDate.ts
    ├── formatPartialDate.test.ts
    └── index.ts
```

### Next.js routes are adapters

A file in `app/` fetches what the page needs and renders a component from a module. The real work lives in the module.

```tsx
// ✅ web/app/people/[id]/page.tsx: a light layer
import { PersonPage, loadPerson } from '@/modules/person';

export default async function Person({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const person = await loadPerson(id);
  return <PersonPage person={person} />;
}
```

```tsx
// 👉 web/modules/person/components/PersonPage/index.tsx: the functionality
export function PersonPage({ person }: PersonPageProps) {
  // ...
}
```

### Absolute imports

Import with the `@/` alias, never with `../` paths.

```ts
// ❌ Bad
import { PersonPage } from '../../../modules/person';

// ✅ Good
import { PersonPage } from '@/modules/person';
```

Each module has an `index.ts` that exports what other parts of the app may use:

```ts
// 👉 web/modules/person/index.ts
export * from './components/PersonPage';
export * from './services';
```

### Layouts

Use Next.js [layouts](https://nextjs.org/docs/app/getting-started/layouts-and-pages) for shared page chrome, so state (input values, scroll position) survives navigation between pages.

```tsx
// 👉 web/app/people/layout.tsx
import { PageShell } from '@/components/PageShell';

export default function PeopleLayout({ children }: { children: React.ReactNode }) {
  return <PageShell>{children}</PageShell>;
}
```

### Data fetching

- All family data comes from the Go API through the client in `@/lib/api`, typed by the generated types. Never query Supabase tables from the web service; Supabase there is for sign-in only.
- Fetch in server components by default. Use client-side fetching only for interaction that needs it, through a hook in the feature's module.
- Keep fetching and transformation in the module's `services/`, not in the page or the component.

### State

- No global state library in v1. Use server components, URL search params and local React state.
- If a screen ever needs shared client state, raise it with the architect before adding a library.

### Service layer

Business logic lives in `modules/<feature>/services/`, not in components. That keeps components readable, lets several components share the logic, and makes it easy to test or mock.

```ts
// 👉 web/modules/person/services/index.ts
export async function loadPerson(id: string): Promise<Person> {
  const response = await api.GET('/people/{id}', { params: { path: { id } } });
  if (response.error) {
    throw new ApiError(response.error);
  }
  return response.data;
}
```

### Environment variables

- Variables without `NEXT_PUBLIC_` stay on the server. Use them by default.
- Add `NEXT_PUBLIC_` only to values the browser may see, such as the public Supabase URL and anon key. Never to a secret.
- List every variable in `.env.example` with a placeholder value.

### Logging

Use the logger from `@/lib/logger`, never `console`. Log ids and error codes only: never names, birth dates, addresses, emails or tokens.

```ts
// ❌ Bad
console.error(`Could not load ${person.firstName}`, error);

// ✅ Good
logger.error({ domain: 'person', context: 'loadPerson', personId: id, code: error.code });
```

### TODO comments

Mark work to revisit with `TODO:` and say why.

```ts
// TODO: remove once every person has a sex value (after the S1 data fix)
```

### Components

#### Where to put them

A component used by one feature lives in that feature's `components/`. A component shared by several features lives in `web/components/`.

#### One folder per component, with an index file

```text
KinTile/
├── index.tsx
├── index.test.tsx
└── useKinTile.ts
```

#### Order inside a component

Types first, then the component in four parts: setup, logic and handlers, guard clauses, markup. Helper functions go at the bottom of the file.

```tsx
type KinTileProps = { kin: Kin };

export function KinTile({ kin }: KinTileProps) {
  // Setup: state and hooks
  const [isOpen, setIsOpen] = useState(false);

  // Logic and event handlers
  const handleOpen = () => setIsOpen(true);

  // Guard clauses
  if (!kin.person) {
    return null;
  }

  // Markup
  return <button onClick={handleOpen}>{labelFor(kin)}</button>;
}

// Helpers
function labelFor(kin: Kin): string {
  // ...
}
```

#### Don't spread props

Pass the fields a component needs, or the whole object, so readers can see what goes in.

```tsx
// ❌ Bad
<KinTile kin={kin} {...props} />

// ✅ Good
<KinTile kin={kin} onSelect={handleSelect} />
```

#### Several small `useEffect` calls rather than one big one

Each effect does one job and cleans up after itself.

```tsx
// ✅ Good
useEffect(() => {
  const handleResize = () => setWidth(window.innerWidth);
  window.addEventListener('resize', handleResize);
  return () => window.removeEventListener('resize', handleResize);
}, []);

useEffect(() => {
  const timer = setInterval(() => setSecondsLeft((s) => Math.max(s - 1, 0)), 1000);
  return () => clearInterval(timer);
}, []);
```

#### Component maps instead of long conditional chains

```tsx
// ❌ Bad
function Dialog({ type }: { type: DialogType }) {
  if (type === 'invite') return <InviteDialog />;
  if (type === 'hide') return <HideDialog />;
  if (type === 'restore') return <RestoreDialog />;
}

// ✅ Good
const DIALOGS: Record<DialogType, React.ComponentType> = {
  invite: InviteDialog,
  hide: HideDialog,
  restore: RestoreDialog,
};

function Dialog({ type }: { type: DialogType }) {
  const Component = DIALOGS[type];
  return <Component />;
}
```

#### Keep business logic out of the UI

Put fetching, state changes and decisions in a custom hook or a service. The component takes data and returns markup.

```tsx
// ✅ Good
export function InviteButton({ personId }: InviteButtonProps) {
  const { onInvite, label, state } = useInvite(personId);
  return <IconButton icon={<MailIcon />} onClick={onInvite} state={state}>{label}</IconButton>;
}
```

#### Write deep components

A good component offers a lot of behaviour behind a small set of props, with sensible defaults. Avoid shallow components that expose every detail as a prop.

```tsx
// ❌ Shallow
<Button icon={} iconLoading={} iconError={} text={} textLoading={} textError={} disabled={} onClick={} />

// ✅ Deep
<IconButton icon={<SaveIcon />} onClick={handleSave} state="loading">Save</IconButton>
```

Several small, deep components are better than one large, shallow one.

### StyleX

StyleX is the only styling tool. Keep styles statically analysable at compile time, keep them next to their component, and let `stylex.props()` handle merging. See the [StyleX docs](https://stylexjs.com/docs/learn).

#### Imports and files

- Import with a namespace: `import * as stylex from '@stylexjs/stylex';`
- Define `const styles = stylex.create({ ... })` in the same file as the component.
- Tokens (`defineVars`, `defineConsts`) live in `web/app/tokens.stylex.ts`, copied from the Family record epic's DESIGN.md. Themes (`createTheme`) go in `.stylex.ts` files too.

#### Authoring styles

- Use static values: no runtime object spreading or computed keys inside `create()`.
- Name keys after their role (`root`, `card`, `title`, `active`), not after CSS values.
- Use tokens for colours, radii, type and spacing instead of literal values.
- Use logical properties (`marginBlock`, `paddingInline`) and explicit units where they are needed.

#### Composition and overrides

- Later arguments to `stylex.props(base, variant, override)` win. Never use `!important` or selector tricks.
- Pass conditions straight into `stylex.props(...)`: `isActive && styles.active`, `variants[tone]`.
- A component that accepts outside styles types the prop as `stylex.StyleXStyles`, never as a `className` string.

#### Motion

Use `stylex.keyframes()` and `viewTransitionClass()`, not global stylesheets.

#### Example

```tsx
import * as stylex from '@stylexjs/stylex';
import { colors, radii, space } from '@/app/tokens.stylex';

const styles = stylex.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: space.md,
  },
  active: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: colors.focus,
  },
});

export function Card({ isActive, sx }: { isActive?: boolean; sx?: stylex.StyleXStyles }) {
  return <div {...stylex.props(styles.card, isActive && styles.active, sx)}>Content</div>;
}
```

### TypeScript

#### Union types, not enums

```ts
// ❌ Bad
enum ParentKind { Biological = 'biological', Adoptive = 'adoptive', Step = 'step' }

// ✅ Good
type ParentKind = 'biological' | 'adoptive' | 'step';
```

API types such as these come from the generated types in `@/lib/api`. Don't redeclare them.

#### Type parameters inline, not as a separate function type

```ts
// ❌ Bad
type AddRecentPerson = (personId: string) => void;
const addRecentPerson: AddRecentPerson = (personId) => { /* ... */ };

// ✅ Good
const addRecentPerson = (personId: string): void => { /* ... */ };
```

---

## API (Go)

### Formatting and linting

- Code is formatted with `gofmt` and `goimports`. Don't argue with the formatter.
- golangci-lint runs in CI (set up in S1). Its errors block a merge.

### Layout

- `cmd/<name>/main.go` reads configuration and wires dependencies. Nothing else.
- Each feature is a package in `internal/<feature>` (`record`, `access`, `analytics`, ...). Shared pieces (partial dates, errors, database connection) live in `internal/shared`.
- HTTP handlers are thin: parse the request, call the feature package, write the response. The rules live in the package.
- People, relationships and photos are read and written only through `record`. Other packages call `record`, never its tables.

### Errors

- Return errors; don't panic in request handling.
- Wrap with context and `%w`: `fmt.Errorf("load person %s: %w", id, err)`.
- A database failure goes through `shared.DBError(op, err)`, never a bare `fmt.Errorf`: it turns a lost connection into `database_unavailable` (E01-REQ-32). A rule failure returns a `*shared.Error` with a code from `shared/errors.go` (BP-6).
- Check for an error kind with `errors.Is` or `errors.As`, never by comparing strings.
- Turn errors into the API error shape `{ "error": { "code", "message" } }` only at the handler.

### Context

- `context.Context` is the first parameter of any function that does I/O.
- Pass it to every pgx call and outgoing request. Never store it in a struct.

### Database

- Queries live in `.sql` files in the feature package that owns them (`internal/record/sql/`, `internal/access/sql/`). sqlc, pinned as a `go tool`, reads the goose migrations as its schema and generates typed pgx code with `$1` parameters into the feature's private `internal/<feature>db` package; `go generate ./...` runs it (BP-8).
- Never put a query in a Go string (test files and `internal/testdb` may keep raw SQL for seeding and counts), and never build SQL with `fmt.Sprintf` or string concatenation. Never hand-edit the generated query files; CI fails on any diff.
- Change the schema only with a new goose migration in `api/migrations/`.
- A change that touches several tables runs in one transaction.

### Logging

- Use `log/slog` with the JSON handler. Never `fmt.Println` or the `log` package.
- Log ids and error codes only: never names, birth dates, addresses, emails or tokens.

### Design

- No package-level mutable state and no `init()`. Pass dependencies in.
- Accept small interfaces, return concrete types. Define an interface in the package that uses it, not the one that implements it.
- Names follow Go's own conventions: short receivers, `ID` and `URL` in capitals, no `Get` prefix on getters.
- Types for the API come from `api/openapi.yaml` through oapi-codegen. Never hand-edit the generated file.

### Tests

- Table-driven tests with `t.Run` and named cases.
- Always run with `-race`.
- Test data uses invented families only.

---

## Branches

Never push to `main`. Work on a branch and open a pull request.

Name a branch `<kind>/<issue>-<title>`: `<issue>` is the GitHub issue number and `<title>` is the issue title in kebab case.

| Work    | Branch                                 |
| ------- | -------------------------------------- |
| Story   | `feat/2-tita-marie-starts-the-record`  |
| Bug     | `fix/<issue>-<title>`                  |
| POC     | `poc/<issue>-<title>`                  |
| Chore   | `chore/<issue>-<title>`                |
| Release | `release/1.2.3`                        |
