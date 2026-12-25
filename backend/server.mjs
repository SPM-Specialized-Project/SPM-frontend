import { fixtureMode } from './repositories/index.mjs';
import { databasePool, closeDatabase } from './repositories/postgres.mjs';
import http from 'node:http';

import { PORT } from './config.mjs';
import { handleRequest } from './routes.mjs';
import { sendJson } from './http.mjs';
import {
  initializeCodePulseExecutions,
  initializeCodePulseGrading,
  initializeCodePulseIssueDetection,
} from './codepulse.mjs';

if (!fixtureMode) await databasePool().query('SELECT version FROM spm.schema_migrations');
await initializeCodePulseExecutions();
await initializeCodePulseGrading();
try {
  await initializeCodePulseIssueDetection();
} catch (error) {
  console.error(`CodePulse issue detection could not initialize (${error?.code ?? 'ASSESSMENT_STORE_ERROR'}).`);
}

const server = http.createServer((request, response) => {
  handleRequest(request, response).catch((error) => {
    const status = Number(error?.status) || 500;
    sendJson(response, status, {
      code: error?.code ?? 'BACKEND_ERROR',
      message: error?.message ?? 'Backend error.',
      ...(error?.errors ? { errors: error.errors } : {}),
      ...(error?.details ? { details: error.details } : {}),
      ...(error?.currentRevision !== undefined ? { currentRevision: error.currentRevision } : {}),
    });
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('SPM Node.js backend listening at http://localhost:' + server.address().port);
  console.log('Persistent storage: ' + (fixtureMode ? 'test fixtures' : 'PostgreSQL'));
});

process.on('SIGTERM', () => server.close(async () => { await closeDatabase(); process.exit(0); }));
