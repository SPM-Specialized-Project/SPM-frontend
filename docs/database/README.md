# PostgreSQL persistence and Chen ERD

The Node backend uses PostgreSQL through repositories. `DATABASE_URL` is required outside the historical fixture test suite. Runtime code does not read, create or update application JSON files. Existing files under `backend/data` are retained as migration inputs, not as a second database.

## ERD

The diagrams use Chen notation: rectangles for entities, ellipses for attributes, underlining for primary keys, diamonds for relationships, and `(min,max)` cardinalities. They are generated from the implemented repository contract. They are not an institutional Bách khoa template.

| Sheet | Preview | Editable source |
| --- | --- | --- |
| Academic structure and LABs | [SVG](erd/01-academic.svg) / [PNG](erd/01-academic.png) | [DOT](erd/01-academic.dot) |
| Student work and grading | [SVG](erd/02-student-work.svg) / [PNG](erd/02-student-work.png) | [DOT](erd/02-student-work.dot) |
| Issue detection and notifications | [SVG](erd/03-issue-detection.svg) / [PNG](erd/03-issue-detection.png) | [DOT](erd/03-issue-detection.dot) |
| Operations and auth sessions | [SVG](erd/04-operations.svg) / [PNG](erd/04-operations.png) | [DOT](erd/04-operations.dot) |

[Open the four-page Draw.io document](erd/spm-chen.drawio). Shapes and connectors are editable. To regenerate, install Graphviz and run `node backend/database/render-erd.mjs`. Set `GRAPHVIZ_DOT` to an absolute executable path if needed.

Solid relationships correspond to foreign keys in the SQL migration. Dashed relationships show application context only. Historical execution, assessment, snapshot and submission records deliberately retain context IDs after live workspaces are purged; the ERD does not claim those IDs have SQL foreign keys. Memberships also accept legacy course IDs such as `13` as well as CodePulse classroom IDs such as `class-1`.

## Storage contract

- `backend/repositories/model.mjs`: allowlist of entities, extracted columns, nested collections and enforced relationships.
- `backend/repositories/postgres.mjs`: pooled connections, parameterized statements, transactional mutation, upserts and point lookup.
- `backend/repositories/index.mjs`: repository factory, issue aggregate unit of work and stale-write rejection for legacy read/save routes.
- `backend/database/migrations/001-relational-repositories.sql`: checked-in schema, indexes and constraints; [full entity dictionary](entity-dictionary.md).
- `backend/database/import-json.mjs`: read-only preflight, atomic import into an empty target, complete round-trip comparison and import digest.

Each entity has its own table and each record has its own primary key. Fields used for relationships, status, source, revision and sequencing have explicit SQL columns. Variable provider/runner payloads and legacy optional properties use `attributes JSONB` on individual rows. Test cases, LAB assignments, execution results, grading results, trace events, evidence references and workspace revisions are separate child tables with `(parent_id, position)` keys and parent foreign keys. Child payloads retain their original API shape. This is a relational/document hybrid; it does not put an entire collection or the issue state into one JSONB row.

`present_fields` distinguishes an absent optional field from an explicit `null`; row order is recorded in `position`. Existing date strings retain text representation so import does not change date-only values, offsets or API output. Numeric revisions/sequences use integers and scores use double precision. API/domain validation continues to validate business values.

Repository mutations use a transaction-scoped advisory lock shared by all writers, then re-read and change the current rows. Issue aggregate changes, backup creation and semester restore use one transaction; reports read a consistent snapshot. Foreign keys between aggregate records are deferred until commit. Read/save routes reject a stale snapshot with `409 REPOSITORY_CONFLICT` rather than silently overwrite another request. Source revision conflicts retain the existing `REVISION_CONFLICT` behavior.

This preserves the current array callback domain services. Those callbacks still load collections and are not intended for unlimited history size. The execution/grading dispatchers remain single-process workers: run one backend process per application database. A database does not itself make the existing in-memory queues or SSE bus distributed.

Auth bearer tokens are stored only as SHA-256 identifiers, with expiry and user email. Login waits for persistence before returning a token. The existing demo user and course catalogs in `seeds.mjs` remain static domain fixtures; they were not JSON stores and this change does not introduce a production identity provider.

Gitea assignment/submission JSON commits remain versioned evidence artifacts. JSON HTTP/SSE payloads, sandbox protocols, fixture inputs and backup serialization are still valid formats. Backup metadata and the serialized semester artifact itself are stored in database repositories.

## Local setup

```powershell
# Use a strong password in your local environment; do not commit it.
$env:SPM_DB_PASSWORD = '<local-password>'
docker compose -p spm-app-db -f deploy/database/compose.yml up -d --wait
$env:DATABASE_URL = 'postgresql://spm:<url-encoded-password>@127.0.0.1:55433/spm_staging'
npm ci --prefix backend
npm --prefix backend run db:migrate

# Existing data: report first, then apply only when there are no errors.
npm --prefix backend run db:import -- 'C:\path\to\quiesced-data'
npm --prefix backend run db:import -- 'C:\path\to\quiesced-data' --apply

# Alternatively, for a NEW development DB only:
# npm --prefix backend run db:seed:demo
npm --prefix backend run db:check
npm run backend
```

`db:seed:demo` is explicit and refuses a populated target. Runtime reads never reseed an empty table. `db:migrate` is idempotent and serialized across deploys. PostgreSQL connections fail closed; no fallback driver is selected after a connection failure. For a remote database use a trusted CA and `DATABASE_SSL=true`; TLS certificate verification is not disabled.

## Import and data quality

Stop writers and preserve a copy of the data directory before preflight/import. The importer maps all application JSON collections, issue subcollections, per-student ledgers, unexpired auth sessions and backup artifacts. `memberships.json` is an obsolete duplicate; `codepulse-memberships.json` is the canonical membership source, matching the current backend. Session tokens are hashed on import; expired sessions are excluded. Backups must have a matching artifact and SHA-256 hash.

Duplicate identities, broken enforced parent links, invalid top-level shapes and invalid backup hashes stop import. PostgreSQL constraints provide a second check. All entity writes, value comparisons and the import marker commit together. Errors roll back the import. Reapplying exactly the same dataset is a no-op; a different dataset requires an empty destination, protecting existing application data.

The checked-in legacy snapshot currently has two orphan assignment versions: `problem-2-v2` references missing `problem-2`, and `problem-draft-v1` references missing `problem-draft`. Preflight reports both. Recover the real parent records from authoritative data or explicitly decide how to handle those historical rows in a reviewed copy before importing. The tool does not invent parent assignments, drop rows or modify the source directory. The deployed host's dataset must be checked independently.

## Debian 13 cutover

Use an application database separate from Gitea's database. Staging and main each need their own application database and role. The optional Compose file uses a separate project and volume; it does not alter the existing Gitea/PostgreSQL stack. For main, use another project, volume, local port, DB name and role, or create a separate DB/role in an application PostgreSQL instance.

1. Provision PostgreSQL 17 and record credentials in `/etc/spm-frontend/staging.env` or `/etc/spm-frontend/backend.env` as `DATABASE_URL=...`. URL-encode password characters. Keep the environment files readable only by the service account/root. Do not place credentials in workflow logs or PRs.
2. Keep the current release and a complete copy of its shared data. Stop the service and wait for writers to exit before making the migration snapshot. For staging: `sudo systemctl stop spm-staging-backend`.
3. In the candidate checkout run `npm ci --prefix backend`, `db:migrate`, then `db:import -- <snapshot-directory>` using that environment. Resolve every reported issue in a separate reviewed copy. Run the same command with `--apply`, then `db:check`.
4. Deploy the candidate release. The deployment scripts install the pinned backend dependencies, run migrations and check for an import marker before switching the current symlink. Missing URL, failed migration or uninitialized database stops deployment before switching releases.
5. Check `/api/health` (`storage: postgresql`), login, roster, autosave/revision conflict, Run/Submit, grading history, notification read receipts, lecturer inspection and semester backup/restore in staging. A successful migration is not evidence that these live acceptance checks passed.
6. Take a PostgreSQL dump after acceptance. Repeat the controlled process separately for main through the existing staging-to-main promotion.

An initial migration must be done while writers are stopped. Do not let the old JSON release and new database release accept writes concurrently. Before any new DB writes, rollback can restore the old release/data snapshot. After new writes, switching back to JSON would lose them; preserve the DB and restore a compatible database release or explicitly reconcile/export the newer records. Do not silently restore an old JSON snapshot over new database work.

For complete disaster recovery use `pg_dump -Fc` and test `pg_restore` into a separate empty database. The semester backup API remains the existing term-scoped artifact workflow, not a replacement for a full database dump. Keep application DB dumps and Gitea backups as separate artifacts.

## Validation

```powershell
docker build -t codepulse-sandbox:1 deploy/sandbox
npm run backend:test
npm run deploy:test

# A disposable DB ONLY: this suite truncates application tables.
$env:DATABASE_URL = 'postgresql://spm_test:<test-password>@127.0.0.1:55489/spm_test'
$env:SPM_DATABASE_TEST = 'true'
npm --prefix backend run db:migrate
npm --prefix backend run db:migrate
npm --prefix backend run test:postgres
```

The PostgreSQL Actions workflow provides its own PostgreSQL 17 service. Historical API tests retain file fixtures under `backend/test/support`; that adapter can load only under `node --test` without `DATABASE_URL`. The PostgreSQL integration suite uses the real production repositories. These are distinct validation layers.

References for transaction/locking semantics: [node-postgres transactions](https://node-postgres.com/features/transactions), [PostgreSQL advisory locks](https://www.postgresql.org/docs/17/explicit-locking.html#ADVISORY-LOCKS), [deferred constraints](https://www.postgresql.org/docs/17/sql-set-constraints.html).
