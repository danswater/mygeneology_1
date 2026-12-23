- source_plan: `_bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-family-links-on-the-profile-plan.md`
  summary: Request validation (`withValidation` in `api/internal/httpapi/middleware.go`) runs before the viewer check, so a malformed request from a caller with no token or a non-admin token gets 422 `invalid_field` rather than 404 `not_found`.
  evidence: Present since S1 for every validated route. No person data leaks (INV-2 holds), but the status code tells a caller the route exists. A fix moves the viewer check ahead of validation for admin-only routes; S3 (1.3) is the natural owner, since it adds relatives as callers.
- source_plan: `_bmad-output/initiative-mygeneology-v1/tickets/epic-family-record/tickets/story-bring-the-api-in-line-with-the-backend-pattern-plan.md`
  summary: AGENTS.md should say to run `go generate ./...` in `api/` after changing any `.sql` query file, and that the sqlc output in `internal/*/internal/*db` is never hand-edited.
  evidence: AGENTS.md ties regeneration to `api/openapi.yaml` only; since #12, CI's clean-diff step covers all of `api/internal`, so an agent editing a `.sql` file without regenerating fails CI.
