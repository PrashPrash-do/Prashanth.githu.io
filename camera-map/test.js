// Run with: node test.js
const assert = require('assert');
const { build, routes } = require('./route.js');
// Two ways from node 1 to node 3: straight past a camera, or a detour through node 4.
const nodes = [[1, 0, 0], [2, 0, 0.001], [3, 0, 0.002], [4, 0.001, 0.001]].map(([id, lat, lon]) => ({ type: 'node', id, lat, lon }));
const data = build([...nodes,
  { type: 'way', id: 10, nodes: [1, 2, 3], tags: { highway: 'residential' } },
  { type: 'way', id: 11, nodes: [1, 4, 3], tags: { highway: 'footway' } },
  { type: 'node', id: 99, lat: 0, lon: 0.001, tags: { man_made: 'surveillance' } }]);
const r = routes(data, { lat: 0, lon: 0 }, { lat: 0, lon: 0.002 });
assert.deepStrictEqual(r.short.path, [1, 2, 3]);
assert.strictEqual(r.short.seen.size, 1);
assert.deepStrictEqual(r.quiet.path, [1, 4, 3]);
assert.strictEqual(r.quiet.seen.size, 0);
assert.ok(r.quiet.length > r.short.length);
assert.strictEqual(routes(data, { lat: 1, lon: 1 }, { lat: 0, lon: 0 }), null);
console.log('All routing tests passed.');
