import assert from 'node:assert/strict';
import { clientKey, createLimiter } from './limiter';
const l = createLimiter({ max: 2, globalMax: 3, maxKeys: 2 });
assert.ok(l.take('a', 0)); assert.ok(l.take('a', 1)); assert.ok(!l.take('a', 2));   // per key
assert.ok(l.take('b', 3)); assert.ok(!l.take('c', 4));                                // global cap 3 in the window
assert.ok(l.take('a', 70000));                                                        // window passed
const m = createLimiter({ max: 5, globalMax: 99, maxKeys: 2 });
assert.ok(m.take('x', 0)); assert.ok(m.take('y', 0)); assert.ok(!m.take('z', 1)); assert.equal(m.size(), 2); // key map is capped
assert.ok(m.take('z', 70000)); assert.ok(m.size() <= 2);                                // stale keys are pruned
assert.equal(clientKey('1.1.1.1, 2.2.2.2'), '2.2.2.2'); assert.equal(clientKey('6.6.6.6, 1.1.1.1, 9.9.9.9'), '9.9.9.9'); assert.equal(clientKey(null), 'direct');
console.log('limiter ok');
