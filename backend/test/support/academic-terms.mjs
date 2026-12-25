import { writeFile } from 'node:fs/promises';
import path from 'node:path';

const DAY = 24 * 60 * 60_000;
const dateFromNow = (days) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

// The built-in seed terms have fixed calendar dates, so tests relying on them start failing
// once a LAB window (or the current date) passes the end of the term. Seed the same terms
// around the current date instead.
export const currentTerms = () => [
  {
    id: 'term-2026-1', courseId: '13', name: '2026 Semester 1', status: 'ACTIVE',
    startDate: dateFromNow(-180), endDate: dateFromNow(180), resetDate: dateFromNow(181),
  },
  {
    id: 'term-2027-1', courseId: '13', name: '2027 Semester 1', status: 'DRAFT',
    startDate: dateFromNow(181), endDate: dateFromNow(330), resetDate: dateFromNow(331),
  },
];

// Call before starting the backend.
export async function seedCurrentTerms(dataDirectory) {
  await writeFile(path.join(dataDirectory, 'codepulse-terms.json'), JSON.stringify(currentTerms()), 'utf8');
}
