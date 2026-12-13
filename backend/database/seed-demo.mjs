import { demoData } from './demo-data.mjs';
import { importLegacy } from './import-json.mjs';
import { closeDatabase } from '../repositories/postgres.mjs';
try { console.log(await importLegacy(demoData())); }
finally { await closeDatabase(); }
