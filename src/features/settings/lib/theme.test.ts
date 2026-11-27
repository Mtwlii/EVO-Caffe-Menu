import assert from 'node:assert/strict';
import { isHex, themeVars } from './theme';
assert.equal(isHex('#12abEF'), true); assert.equal(isHex('red'), false); assert.equal(isHex('#12345'), false);
let v = themeVars({ primary: '#112233', bg: 'bad' }, 'admin');
assert.equal(v['--a-cyan'], '#112233'); assert.equal(v['--a-bg'], null);
v = themeVars({ primary: '#112233', text: '#ffffff', bg: '#000000' }, 'site');
assert.equal(v['--brand'], '#112233'); assert.match(String(v['--brand-deep']), /#112233 82%/); assert.match(String(v['--text-soft']), /#ffffff 72%, #000000/);
assert.equal(themeVars({}, 'site')['--brand'], null);
console.log('theme ok');
