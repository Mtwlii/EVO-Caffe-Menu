import assert from 'node:assert/strict';
import { test } from 'node:test';
import { billText, waPhone, waUrl } from './wa';

test('waPhone normalises Egyptian numbers', () => {
  assert.equal(waPhone('01012345678'), '201012345678');
  assert.equal(waPhone('+20 101 234 5678'), '201012345678');
  assert.equal(waPhone('00201012345678'), '201012345678');
  assert.equal(waPhone('1012345678'), '201012345678');
  assert.equal(waPhone('201012345678'), '201012345678');
  assert.equal(waPhone('966501234567'), '966501234567');
});

test('waPhone rejects what is not a number', () => {
  assert.equal(waPhone(''), null);
  assert.equal(waPhone('abc'), null);
  assert.equal(waPhone('12345'), null);
  assert.equal(waPhone('0101234567890123456'), null);
  assert.equal(waPhone('0123456789'), null); // 10 digits starting 0: not an EG mobile
});

test('billText carries the bill and the thanks line', () => {
  const t = billText({
    place: 'ترابيزة 3', customerName: 'محمود', meta: [['الوقت', '10:30']],
    lines: [['2 × بيبسي', '70 جنيه'], ['   فردي · 40 د', '', 'sub']],
    totals: [['المجموع', '150 جنيه'], ['الإجمالي', '150 جنيه', 'total']],
  }, { brand: 'EVO CAFE', thanks: 'نورتنا، هستناك تنورنا تاني' });
  assert.match(t, /^EVO CAFE\nترابيزة 3\nالاسم: محمود\nالوقت: 10:30/);
  assert.match(t, /• 2 × بيبسي — 70 جنيه/);
  assert.doesNotMatch(t, /فردي/);           // sub lines stay off the WhatsApp text
  assert.match(t, /الإجمالي: 150 جنيه/);
  assert.match(t, /نورتنا، هستناك تنورنا تاني$/);
});

test('waUrl encodes the text', () => {
  assert.equal(waUrl('201012345678', 'a b'), 'https://wa.me/201012345678?text=a%20b');
});
