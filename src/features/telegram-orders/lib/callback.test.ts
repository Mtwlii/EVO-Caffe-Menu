import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseStatusCallback, statusLine, withStatusLine } from './callback';

test('parseStatusCallback reads the three buttons', () => {
  const id = '3f1c9a52-6a4e-4d7b-9a51-1f2e3d4c5b6a', key = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
  assert.deepEqual(parseStatusCallback('s:' + id + ':' + key + ':a'), { id, key, status: 'accepted' });
  assert.deepEqual(parseStatusCallback('s:' + id + ':' + key + ':p'), { id, key, status: 'preparing' });
  assert.deepEqual(parseStatusCallback('s:' + id + ':' + key + ':r'), { id, key, status: 'ready' });
});

test('parseStatusCallback ignores anything else', () => {
  assert.equal(parseStatusCallback(''), null);
  assert.equal(parseStatusCallback(undefined), null);
  assert.equal(parseStatusCallback('hello'), null);
  assert.equal(parseStatusCallback('s::key:r'), null);
  assert.equal(parseStatusCallback('s:id::r'), null);
  assert.equal(parseStatusCallback('s:id:key:x'), null);
  assert.equal(parseStatusCallback('s:' + 'a'.repeat(200) + ':k:r'), null);
});

test('withStatusLine replaces or appends the status line', () => {
  assert.equal(withStatusLine('طلب\n\nالإجمالي: 90 جنيه', 'ready'), 'طلب\n\nالإجمالي: 90 جنيه\n\nالحالة: جاهز ✅');
  assert.equal(withStatusLine('طلب\n\nالحالة: مقبول', 'ready'), 'طلب\n\nالحالة: جاهز ✅');
  assert.equal(withStatusLine('طلب\nالحالة: مقبول\nشكراً', 'preparing'), 'طلب\nالحالة: بيتحضّر 👨‍🍳\nشكراً');
});

test('statusLine falls back to the raw status', () => {
  assert.equal(statusLine('accepted'), 'الحالة: مقبول');
  assert.equal(statusLine('weird'), 'الحالة: weird');
});

test('withStatusLine replaces a status line written in the other language', () => {
  assert.equal(withStatusLine('order\n\nالحالة: مقبول', 'ready', 'en'), 'order\n\nStatus: Ready ✅');
  assert.equal(withStatusLine('order\n\nStatus: Accepted', 'ready', 'ar'), 'order\n\nالحالة: جاهز ✅');
});
