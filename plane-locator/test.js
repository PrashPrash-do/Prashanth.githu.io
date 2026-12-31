const assert = require('assert');
const D = require('./locate.js');
const points = [];
for (let t = 0; t <= 80; t += 2) points.push([t, D.heard(t, 110, 3000, 1500, 120, 1000)]);
const r = D.fit(points, 120, 1000);
assert.ok(Math.abs(r.along - 3000) < 100 && Math.abs(r.side - 1500) < 150 && Math.abs(r.f0 - 110) < 1, JSON.stringify(r));
const tone = Float32Array.from({ length: 8000 * 4 }, (_, i) => Math.sin((2 * Math.PI * 200 * i) / 8000));
assert.ok(D.pitches(tone, 8000).every(([, f]) => Math.abs(f - 200) <= 2), JSON.stringify(D.pitches(tone, 8000)));
console.log('Doppler tests passed.');
