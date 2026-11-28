import assert from 'node:assert/strict';
import { brandFromConfig, DEFAULT_BRAND } from './brand';
import { mergeContact, safeImg, safeUrl } from './contact';
// links: https only, no script URLs
assert.equal(safeUrl('javascript:alert(1)'), ''); assert.equal(safeUrl('http://x.com'), ''); assert.equal(safeUrl('https://x.com/a?b=1'), 'https://x.com/a?b=1');
assert.equal(safeUrl('https://x.com/"onmouseover=1'), ''); assert.equal(safeUrl('https://x.com/ a'), '');
assert.equal(safeImg('/brands/x/logo.svg'), '/brands/x/logo.svg'); assert.equal(safeImg('//evil.com/x.png'), ''); assert.equal(safeImg('data:image/svg+xml;base64,AAA'), ''); assert.equal(safeImg('/a/../b'), ''); assert.equal(safeImg('/ok/logo.png'), '/ok/logo.png');
const c = mergeContact({ whatsapp: '+20 100-853-3066', phone: 'call me', address: 'x'.repeat(500), map: 'javascript:1', autoOrder: false, instagram: 'https://instagram.com/a' });
assert.equal(c.whatsapp, '201008533066'); assert.equal(c.phone, ''); assert.equal(c.address.length, 160); assert.equal(c.map, ''); assert.equal(c.autoOrder, false); assert.equal(c.instagram, 'https://instagram.com/a');
assert.deepEqual(mergeContact(null), mergeContact(undefined)); assert.equal(mergeContact('x' as any).autoOrder, true);
// brand from the stored config
const b = brandFromConfig({ brand: { name: '  Moon Beans  ', logo_url: 'javascript:1' }, currency: 'ريال', locale: 'ar-SA', lang: 'en', dir: 'ltr', cover_url: '/brands/m/c.jpg', contact: { whatsapp: '966500000000' } });
assert.equal(b.name, 'Moon Beans'); assert.equal(b.logo_url, ''); assert.equal(b.currency, 'ريال'); assert.equal(b.locale, 'ar-SA'); assert.equal(b.dir, 'ltr'); assert.equal(b.lang, 'en'); assert.equal(b.cover_url, '/brands/m/c.jpg'); assert.equal(b.contact.whatsapp, '966500000000');
const d = brandFromConfig(null); assert.equal(d.name, DEFAULT_BRAND.name); assert.equal(d.currency, 'جنيه'); assert.equal(d.locale, 'ar-EG'); assert.equal(d.dir, 'rtl');
assert.equal(brandFromConfig({ locale: '<x>' }).locale, 'ar-EG');
console.log('brand ok');
