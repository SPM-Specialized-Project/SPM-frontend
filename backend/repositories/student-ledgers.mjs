import { createHash } from 'node:crypto';
import { repository, fixtureMode } from './index.mjs';
const fixtures = fixtureMode ? await import('../test/support/fixture-ledgers.mjs') : null;
const key = (email) => createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex');
export async function readStudentLedger(email) {
  if (fixtures) return fixtures.readStudentSubmissions(email);
  return (await repository('studentSubmissions').read()).filter((record) => record.accountKey === key(email));
}
export const readAllStudentLedgers = () => fixtures ? fixtures.readAllStudentSubmissions() : repository('studentSubmissions').read();
export async function saveStudentLedger(email, submission) {
  if (fixtures) return fixtures.saveStudentSubmission(email, submission);
  const accountKey = key(email);
  await repository('studentSubmissions').upsert({ ...submission, accountKey });
  return { accountKey, submissions: await readStudentLedger(email) };
}
export async function purgeStudentLedgers(termId, classroomIds) {
  if (fixtures) return fixtures.purgeStudentLedgers(termId, classroomIds);
  return repository('studentSubmissions').mutate((records) => {
    const retained = records.filter((item) => item.termId !== termId && !classroomIds.has(item.classroomId));
    const count = records.length - retained.length;
    records.splice(0, records.length, ...retained); return count;
  });
}
