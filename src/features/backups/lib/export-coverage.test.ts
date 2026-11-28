import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Every table a migration creates must be in the LATEST export_all() list, so a restore never loses data.
const EXCLUDED = ['app_secrets']; // password hashes: no API access, never exported
const dir = join(process.cwd(), 'supabase', 'migrations');
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const tables = new Set<string>();
for (const f of files) for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/create table (?:if not exists )?public\.([a-z_]+)/g)) tables.add(m[1]);
const last = files.filter((f) => /function public\.export_all\(\)/.test(readFileSync(join(dir, f), 'utf8'))).pop()!;
const body = readFileSync(join(dir, last), 'utf8');
const listed = new Set([...(body.match(/array\[([^\]]+)\]/)![1].matchAll(/'([a-z_]+)'/g))].map((m) => m[1]));
listed.add('orders'); // exported separately (without edit_key)
const missing = [...tables].filter((t) => !listed.has(t) && !EXCLUDED.includes(t));
assert.deepEqual(missing, [], 'tables missing from export_all (' + last + '): ' + missing.join(', '));
const ghosts = [...listed].filter((t) => !tables.has(t));
assert.deepEqual(ghosts, [], 'export_all lists tables no migration creates: ' + ghosts.join(', '));
console.log('export coverage ok (' + tables.size + ' tables, ' + last + ')');
