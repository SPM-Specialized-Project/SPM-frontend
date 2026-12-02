# SCRUM-20 authorization implementation

Configure PostgreSQL and import data using [the database runbook](../docs/database/README.md), then run `npm run backend` and `npm run backend:test` from the repository root. The server listens on `127.0.0.1:4000` by default. Set `BACKEND_PORT` and `DATABASE_URL` to configure the listener and database. `BACKEND_DATA_DIRECTORY` is retained for legacy migration/test fixtures.

`POST /api/auth/login` is public. All other API routes except `/api/health` require `Authorization: Bearer <accessToken>`. `GET /api/auth/me` validates the current session. Sessions persist as hashed bearer-token identities in PostgreSQL and expire after eight hours. The existing legacy role and email fields in request bodies and query strings are ignored for authorization. They can be removed from frontend API types in a follow-up cleanup.

CodePulse demo users: `student@gmail.com` / `student123`, `student2@gmail.com` / `student2123`, `lecturer@gmail.com` / `lecturer123`, `lecturer2@gmail.com` / `lecturer2123`, and `admin@gmail.com` / `admin123`. These are development fixtures, not production credentials.

## CodePulse endpoints

| Endpoint | Access |
| --- | --- |
| `GET /api/codepulse/classrooms/:id` | Active student member or assigned lecturer |
| `GET /api/codepulse/classrooms/:id/dashboard` | Assigned lecturer |
| `GET /api/codepulse/classrooms/:id/problems/:problemId` | Active student member or assigned lecturer; student response omits hidden cases and runner trace |
| `GET /api/codepulse/workspaces/:id` | Active student owner or assigned lecturer; admin denied |
| `PATCH /api/codepulse/workspaces/:id` | Active student owner only; accepts `sourceCode` and required `baseRevision` |
| `PATCH /api/codepulse/memberships/:id` | Admin only; accepts `{ "status": "active" }` or `{ "status": "revoked" }` |

The demo domain is isolated from legacy course data. Classroom and problem fixtures are in `codepulse.mjs`; memberships and workspaces are persisted through database repositories; demo seeding is explicit. Workspace saves compare `baseRevision` with the stored revision and return `409 REVISION_CONFLICT` rather than overwrite a newer save. Each successful code change appends a revision snapshot and advances the workspace revision by one; the save response is sent after the database transaction commits. Workspace GET responses expose the latest revision and `updatedAt` metadata without returning the complete revision history. Every request re-reads membership status, so revocation affects the next API request.

## Remaining integration work

The demo user/course catalogs remain static fixtures; a production identity provider remains outside this persistence migration. Realtime revocation, audited admin privilege escalation, and authorization of future endpoints must be implemented when those components are added. Replace fixture credentials before production use.
