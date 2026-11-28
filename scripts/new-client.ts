// npm run new-client -- clients/<name>.json   ->   out/<slug>/setup.sql + out/<slug>/env.example
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { envFile, setupSql, validateClient, type ClientFile } from '../src/features/white-label/lib/setup';
const file = process.argv[2];
if (!file) { console.error('usage: npm run new-client -- clients/<name>.json'); process.exit(2); }
let c: ClientFile;
try { c = JSON.parse(readFileSync(file, 'utf8')); } catch (e: any) { console.error('cannot read ' + file + ': ' + e.message); process.exit(2); }
const problems = validateClient(c);
if (problems.length) { console.error('Fix these first:\n- ' + problems.join('\n- ')); process.exit(1); }
const slug = (c.slug || c.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'client';
const dir = 'out/' + slug; mkdirSync(dir, { recursive: true });
writeFileSync(dir + '/setup.sql', setupSql(c));
writeFileSync(dir + '/env.example', envFile(c, randomBytes(24).toString('hex')), { mode: 0o600 });
console.log('Wrote ' + dir + '/setup.sql and ' + dir + '/env.example\nNext: docs/NEW-CLIENT.md (steps 3 onwards).');
