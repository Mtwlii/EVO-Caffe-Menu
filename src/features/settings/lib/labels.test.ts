import assert from 'node:assert/strict';
import { parseSwaps, swapText } from './labels';
const s = parseSwaps('الغرف=>الأوض\nbad line\n=>x\nمشغولة => مستخدمة ', 'ريال');
assert.deepEqual(s, [['الغرف', 'الأوض'], ['مشغولة', 'مستخدمة'], ['جنيه', 'ريال']]);
assert.equal(swapText('الغرف 50 جنيه', s), 'الأوض 50 ريال');
assert.deepEqual(parseSwaps('', 'جنيه'), []);
console.log('labels ok');
