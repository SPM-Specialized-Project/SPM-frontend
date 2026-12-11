import { models, tableName, foreignKeys } from '../repositories/model.mjs';
const q = (value) => `"${value}"`;
export function schemaSql() {
  const sql = ['CREATE SCHEMA IF NOT EXISTS spm;', 'CREATE TABLE IF NOT EXISTS spm.schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());'];
  for (const [name, model] of Object.entries(models)) {
    const table = tableName(name);
    sql.push(`CREATE TABLE spm.${q(table)} (\n  id text PRIMARY KEY,\n  position bigint NOT NULL,\n  attributes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(attributes) = 'object'),\n  present_fields text[] NOT NULL DEFAULT '{}',\n  ${Object.entries(model.fields).map(([field, type]) => `${q(field)} ${type}`).join(',\n  ')}\n);`);
    for (const field of Object.keys(model.fields).filter((field) => /Id$|Email$|status$|state$|expiresAt$/.test(field))) {
      sql.push(`CREATE INDEX ON spm.${q(table)} (${q(field)});`);
    }
    for (const childTable of Object.values(model.children)) {
      sql.push(`CREATE TABLE spm.${q(childTable)} (parent_id text NOT NULL REFERENCES spm.${q(table)}(id) ON DELETE CASCADE, position integer NOT NULL, attributes jsonb NOT NULL CHECK (jsonb_typeof(attributes) = 'object'), PRIMARY KEY (parent_id, position));`);
    }
  }
  for (const [from, field, to] of foreignKeys) sql.push(`ALTER TABLE spm.${q(tableName(from))} ADD FOREIGN KEY (${q(field)}) REFERENCES spm.${q(tableName(to))}(id) DEFERRABLE INITIALLY DEFERRED;`);
  sql.push('CREATE UNIQUE INDEX notification_recipient ON spm.notification_reads ("caseId", "recipientEmail");');
  sql.push('CREATE UNIQUE INDEX active_group_membership ON spm.group_members ("caseId") WHERE "detachedAt" IS NULL;');
  sql.push('CREATE UNIQUE INDEX submission_request_identity ON spm.submissions ("workspaceId", (attributes->>\'requestKey\')) WHERE kind = \'CODE_SUBMISSION\';');
  return `${sql.join('\n\n')}\n`;
}
