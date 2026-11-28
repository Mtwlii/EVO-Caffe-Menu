// Key parity: every Arabic sentence passed to T()/TV()/tl()() in the code has an English entry, no entry is dead, and
// placeholders ({0}, {1}) match. This is what stops a screen from shipping half-translated.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { EN } from './en';
import { translate } from './index';

function walk(d: string, o: string[] = []): string[] {
  for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p, o); else if (/\.(ts|tsx)$/.test(p) && !/\.test\./.test(p)) o.push(p); }
  return o;
}
const ROOT = path.resolve(__dirname, '..', '..');
const used = new Map<string, string>(); const dynamic: string[] = [];
for (const f of walk(ROOT)) {
  const src = fs.readFileSync(f, 'utf8'); const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visit = (n: ts.Node) => {
    if (ts.isCallExpression(n)) {
      const e = n.expression; const a = n.arguments[0];
      const isT = ts.isIdentifier(e) && (e.text === 'T' || e.text === 'TV');
      const isTl = ts.isCallExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'tl';
      const isTr = ts.isIdentifier(e) && e.text === 'translate';
      const arg = isTr ? n.arguments[1] : a;
      if ((isT || isTl || isTr) && arg) {
        if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) used.set(arg.text, path.relative(ROOT, f));
        else if (!f.includes('i18n')) dynamic.push(path.relative(ROOT, f) + ': ' + arg.getText().slice(0, 50));
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}
const ph = (s: string) => (s.match(/\{\d+\}/g) || []).sort().join(',');

test('every translated sentence has an English entry', () => {
  const missing = [...used.keys()].filter((k) => !EN[k] || !EN[k].trim());
  assert.deepEqual(missing.map((k) => k + '  (' + used.get(k) + ')'), []);
});
test('no dead English entries', () => {
  const dead = Object.keys(EN).filter((k) => !used.has(k));
  assert.deepEqual(dead, []);
});
test('placeholders match', () => {
  const bad = Object.keys(EN).filter((k) => ph(k) !== ph(EN[k]));
  assert.deepEqual(bad, []);
});
test('T() is only called with a literal sentence (dynamic keys cannot be checked)', () => { assert.deepEqual(dynamic, []); });
test('translate: arabic passthrough, english lookup, fallback, placeholders', () => {
  assert.equal(translate('ar', 'حفظ'), 'حفظ');
  const k = Object.keys(EN)[0]; assert.equal(translate('en', k), EN[k]);
  assert.equal(translate('en', 'نص مش موجود'), 'نص مش موجود');
  assert.equal(translate('en', 'a {0} b {1}', 1, 'x'), 'a 1 b x');
});
test('D() translates only known default venue data, never anything else', async () => {
  const { D, setDeviceLang } = await import('./index');
  setDeviceLang('en', false); assert.equal(D('مسائية'), 'Evening'); assert.equal(D('وردية الصيف'), 'وردية الصيف');
  setDeviceLang('ar', false); assert.equal(D('مسائية'), 'مسائية');
});
