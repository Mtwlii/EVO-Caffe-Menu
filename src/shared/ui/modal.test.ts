import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

test('every admin overlay goes through <Modal> (close button, Esc, outside tap): no hand-made bill-ov', () => {
  const bad = walk('src').filter((f) => /\.tsx$/.test(f) && !f.endsWith('shared/ui/Modal.tsx') && /className="bill-ov"/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(bad, []);
});
test('Modal renders a close button and handles Escape', () => {
  const s = readFileSync('src/shared/ui/Modal.tsx', 'utf8');
  assert.ok(/className="modal-x"/.test(s) && /Escape/.test(s) && /e\.target === e\.currentTarget/.test(s));
});
