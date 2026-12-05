import { COURSE_REQUESTS_FILE, MEMBERSHIPS_FILE, REGISTRATIONS_FILE, SESSIONS_FILE, SUBMISSIONS_FILE } from '../config.mjs';
import { INITIAL_COURSE_REQUESTS, INITIAL_MEMBERSHIPS, INITIAL_REGISTRATIONS, INITIAL_SESSIONS, INITIAL_SUBMISSIONS, normalizeCourse13Memberships } from './seeds.mjs';
import { readRecords, saveRecords, mutateRecords } from '../repositories/index.mjs';
const collections = {
  sessions: [SESSIONS_FILE, INITIAL_SESSIONS],
  registrations: [REGISTRATIONS_FILE, INITIAL_REGISTRATIONS],
  courseRequests: [COURSE_REQUESTS_FILE, INITIAL_COURSE_REQUESTS],
  memberships: [MEMBERSHIPS_FILE, INITIAL_MEMBERSHIPS],
};
export const ensureDataDirectory = async () => {};
export async function readCollection(name) {
  if (!collections[name]) throw new Error('Unknown collection ' + name);
  const records = await readRecords(...collections[name]);
  return name === 'memberships' ? normalizeCourse13Memberships(records) : records;
}
export const saveCollection = (name, records) => saveRecords(collections[name][0], records);
export const readSubmissions = () => readRecords(SUBMISSIONS_FILE, INITIAL_SUBMISSIONS);
export const saveSubmissions = (records) => saveRecords(SUBMISSIONS_FILE, records);
export const mutateSubmissions = (callback) => mutateRecords(SUBMISSIONS_FILE, INITIAL_SUBMISSIONS, callback);
