// Find where a listener stood from how a passing plane's pitch changed.
// Assumes level flight in a straight line at constant speed.
(function (root) {
  const C = 340; // speed of sound, m/s

  // Pitch heard at time t (seconds) by a listener `along` metres down the track from
  // where the plane was at t = 0, and `side` metres to one side.
  function heard(t, f0, along, side, speed, height) {
    let te = t;
    for (let i = 0; i < 40; i++) te = (te + t - Math.hypot(speed * te - along, side, height) / C) / 2; // when the sound left
    const dx = speed * te - along, r = Math.hypot(dx, side, height);
    return f0 / (1 + (speed * dx) / r / C);
  }

  function score(points, along, side, speed, height) {
    let sum = 0;
    const k = points.map(([t, f]) => { const m = heard(t, 1, along, side, speed, height); sum += f / m; return m; });
    const f0 = sum / points.length; // best source pitch for this position
    const err = Math.sqrt(points.reduce((s, [, f], i) => s + (f - f0 * k[i]) ** 2, 0) / points.length);
    return { along, side, f0, err };
  }

  // Coarse grid, then keep zooming in on the best cell.
  function fit(points, speed, height) {
    let best = { err: Infinity }, a = 0, s = 5000, wa = 15000, ws = 5000;
    for (let round = 0; round < 7; round++) {
      for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
        const found = score(points, a + (wa * i) / 10, Math.max(0, s + (ws * j) / 10), speed, height);
        if (found.err < best.err) best = found;
      }
      a = best.along; s = best.side; wa /= 4; ws /= 4;
    }
    return best;
  }

  // Move `metres` from a point on a compass bearing.
  function move({ lat, lon }, bearing, metres) {
    const b = (bearing * Math.PI) / 180;
    return { lat: lat + (metres * Math.cos(b)) / 111320, lon: lon + (metres * Math.sin(b)) / (111320 * Math.cos((lat * Math.PI) / 180)) };
  }

  // Strongest pitch between 50 and 600 Hz in half-second slices of audio.
  function pitches(samples, rate) {
    const size = 2 ** Math.round(Math.log2(rate / 2)), out = [];
    const power = (start, f) => { // Goertzel
      const w = (2 * Math.PI * f) / rate;
      let a = 0, b = 0;
      for (let i = 0; i < size; i += 4) { const x = samples[start + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size)); [a, b] = [x + 2 * Math.cos(4 * w) * a - b, a]; }
      return a * a + b * b - 2 * Math.cos(4 * w) * a * b;
    };
    let last = null;
    for (let start = 0; start + size <= samples.length; start += size) {
      const lo = last ? last * 0.92 : 50, hi = last ? last * 1.08 : 600;
      let best = lo, p = -1;
      for (let f = lo; f <= hi; f += 1) { const q = power(start, f); if (q > p) { p = q; best = f; } }
      if (p <= 0) continue;
      last = best;
      out.push([(start + size / 2) / rate, best]);
    }
    return out;
  }

  const api = { heard, fit, move, pitches };
  if (typeof module !== 'undefined') module.exports = api; else root.Doppler = api;
})(this);
