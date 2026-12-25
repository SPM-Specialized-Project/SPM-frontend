import { randomBytes, createHash } from 'node:crypto';
import { repository } from './repositories/index.mjs';
const sessions = repository('authSessions');
const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
export async function createSession(user) {
  const token = randomBytes(32).toString('hex');
  await sessions.upsert({ id: tokenHash(token), email: user.email, expiresAt: Date.now() + 8 * 60 * 60 * 1000 });
  return token;
}
export async function getSessionUser(request, users) {
  const match = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.authorization ?? '');
  if (!match) return null;
  const session = await sessions.findById(tokenHash(match[1]));
  if (!session || session.expiresAt <= Date.now()) return null;
  return users.find((user) => user.email === session.email) ?? null;
}
