import assert from 'node:assert/strict';
import { mergeConfig, textToTypes, typesToText, textToShifts } from './config';
import { permOn } from './perms';
const c = mergeConfig({ theme: { primary: '#fff' }, receipt: { width: 58, logo: true } });
assert.equal(c.receipt.width, 58); assert.equal((c as any).theme.primary, '#fff'); assert.equal((c.receipt as any).logo, true);
assert.equal(mergeConfig(null).currency, 'جنيه');
assert.deepEqual(textToTypes('ps5|PS5\nBAD ID|x\nvip|VIP'), [{ id: 'ps5', label: 'PS5' }, { id: 'vip', label: 'VIP' }]);
assert.equal(typesToText([{ id: 'a', label: 'A' }]), 'a|A');
assert.equal(textToShifts(' a \n\n b').length, 2);
assert.equal(permOn({}, 'close'), true); assert.equal(permOn({}, 'advance'), false); assert.equal(permOn({ close: false }, 'close'), false);
console.log('settings ok');
assert.equal(permOn({}, 'menu_edit'), false); assert.equal(permOn({ menu_edit: true }, 'menu_edit'), true); assert.equal(permOn({}, 'reprint'), true); assert.equal(permOn({ reprint: false }, 'reprint'), false); assert.equal(permOn({}, 'move'), true);
for (const k of ['rates_edit', 'rooms_edit', 'reports_view', 'stock_reports', 'codes_edit']) { assert.equal(permOn({}, k), false); assert.equal(permOn({ [k]: true }, k), true); }
assert.equal(permOn({}, 'income'), true); assert.equal(permOn({}, 'reprint'), true);
