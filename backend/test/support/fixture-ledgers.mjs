import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { STUDENT_SUBMISSIONS_DIRECTORY as studentSubmissionsDirectory } from '../../config.mjs';
if (!process.env.NODE_TEST_CONTEXT) throw new Error('Fixture ledgers are test-only');
const normalizeEmail = (value) => String(value).trim().toLowerCase();
const studentAccountKey = (email) => createHash('sha256').update(normalizeEmail(email)).digest('hex');
let studentSubmissionQueue = Promise.resolve();

export async function readStudentSubmissions(email) {
  const file = path.join(studentSubmissionsDirectory, `${studentAccountKey(email)}.json`);
  try {
    const submissions = JSON.parse(await readFile(file, 'utf8'));
    if (!Array.isArray(submissions)) throw new Error(`Invalid submission ledger: ${file}`);
    return submissions;
  } catch (error) {
    if (error?.code === 'ENOENT') return [];
    throw error;
  }
}

export async function readAllStudentSubmissions() {
  await mkdir(studentSubmissionsDirectory, { recursive: true });
  const files = await readdir(studentSubmissionsDirectory);
  const ledgers = await Promise.all(files
    .filter((file) => file.endsWith('.json'))
    .map(async (file) => {
      const submissions = JSON.parse(await readFile(path.join(studentSubmissionsDirectory, file), 'utf8'));
      if (!Array.isArray(submissions)) throw new Error(`Invalid submission ledger: ${file}`);
      return submissions;
    }));
  return ledgers.flat();
}

export function saveStudentSubmission(email, submission) {
  const result = studentSubmissionQueue.then(async () => {
    const accountKey = studentAccountKey(email);
    const file = path.join(studentSubmissionsDirectory, `${accountKey}.json`);
    await mkdir(studentSubmissionsDirectory, { recursive: true });
    const submissions = await readStudentSubmissions(email);
    submissions.push(submission);
    await writeFile(file, `${JSON.stringify(submissions, null, 2)}\n`, 'utf8');
    return { accountKey, submissions };
  });
  studentSubmissionQueue = result.catch(() => {});
  return result;
}


export async function purgeStudentLedgers(termId, classroomIds) {
  let count = 0;
      try {
        const studentFiles = await readdir(studentSubmissionsDirectory, { withFileTypes: true });
        for (const entry of studentFiles.filter((item) => item.isFile() && item.name.endsWith('.json'))) {
          const file = path.join(studentSubmissionsDirectory, entry.name);
          const records = JSON.parse(await readFile(file, 'utf8'));
          if (!Array.isArray(records)) continue;
          const retained = records.filter((item) => item.termId !== termId && !classroomIds.has(item.classroomId));
          count += records.length - retained.length;
          if (retained.length === 0 && records.length > 0) await rm(file, { force: true });
          else if (retained.length !== records.length) await writeFile(file, `${JSON.stringify(retained, null, 2)}\n`, 'utf8');
        }
      } catch (error) {
        if (error?.code !== 'ENOENT') throw error;
      }

  return count;
}
