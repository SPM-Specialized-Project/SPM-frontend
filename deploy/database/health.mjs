export async function verifyDatabaseHealth(origin, request = fetch) {
  const response = await request(`${origin}/api/health`, { signal: AbortSignal.timeout(10000), headers: { 'Cache-Control': 'no-cache' } });
  if (!response.ok) throw new Error(`Backend database health failed (HTTP ${response.status}).`);
  const data = await response.json();
  if (data.ok !== true || data.storage !== 'postgresql') throw new Error('The deployed backend did not report PostgreSQL storage; refusing to mark this deployment healthy.');
}
