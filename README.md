<p align="center">
  <img src="docs/logo.svg" alt="MyGeneology" width="480">
</p>

<p align="center">
  A private family-tree website for one extended family.<br>
  Relatives sign in, find anyone, and fill in what the record is missing.
</p>

---

## What it is

MyGeneology keeps one family's record in one place: its people, how they are
related, and their photos. An admin starts the record and invites relatives.
Relatives can add to it, answer gap questions, and send in corrections through
fill-in links. The site is built for phones first.

The code is public. The family's data never goes into this repository.

## How it is built

| Part     | Where       | What                                                           |
| -------- | ----------- | -------------------------------------------------------------- |
| Web      | `web/`      | Next.js and StyleX. Uses Supabase for sign-in only.            |
| API      | `api/`      | Go. The only part that reads or writes the database and photos. |
| Database | `supabase/` | Supabase Postgres and storage, with goose migrations in `api/migrations/`. |
| Journeys | `tests/`    | Playwright end-to-end tests against the local stack.           |

Both services run on Google Cloud Run in Singapore. `api/openapi.yaml` is the
contract between them, and the typed clients on both sides are generated from it.

## Run it locally

You need Go 1.27.5, Node 26, libvips 8.19 with HEIC support, and the
[Supabase CLI](https://supabase.com/docs/guides/cli).

```sh
# 1. Start the local Supabase stack and apply the migrations
supabase start
cd api
go tool goose -dir migrations postgres "postgresql://postgres:postgres@127.0.0.1:54322/postgres" up

# 2. Start the API (copy api/.env.example to api/.env first;
#    the local values come from `supabase status -o env`)
set -a; . ./.env; set +a; go run ./cmd/api

# 3. In another shell, start the web app (copy web/.env.example to web/.env.local first)
cd web
npm install        # once per clone; also turns on the gitleaks pre-commit hook
npm run dev
```

On macOS, put `PKG_CONFIG_PATH=/opt/homebrew/opt/libarchive/lib/pkgconfig`
before Go builds and tests. Without it, cgo can't find libvips's libarchive.

## Test it

```sh
# Go, including the integration tests (they skip silently without a database)
cd api
TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres go test -race ./...

# Web
cd web
npm run lint && npm run typecheck && npm test

# End-to-end journeys (stop anything on ports 3000 and 18080 first)
cd tests
npx playwright test
```

Playwright empties the local stack's people and admin, so don't point it at
data you want to keep.

## Contributing

- Read [`AGENTS.md`](AGENTS.md) and [`docs/coding-standards.md`](docs/coding-standards.md) before writing code.
- Never push to `main`. Name a branch `<kind>/<issue>-<title>` and open a pull request.
- Tickets are [GitHub Issues](https://github.com/danswater/mygeneology_1/issues). Planning lives in `_bmad-output/initiative-mygeneology-v1/`.
- After changing `api/openapi.yaml` or a `.sql` query, regenerate the code. CI fails if the generated files are out of date.
- Use invented families only, in tests, fixtures, seed data, screenshots, issues and commits. Never commit real names, photos, emails, addresses or GEDCOM files.
