// Flag ships that move slowly near an undersea cable for a long time.
(function (root) {
  const rad = Math.PI / 180;
  const NEAR = 1000;              // metres from a cable
  const SLOW = [0.5, 7];          // knots: the range in which an anchor could be dragging
  const MINUTES = 10;

  function toSegment(p, a, b) {
    const k = Math.cos(p.lat * rad);
    const ax = (a.lon - p.lon) * k, ay = a.lat - p.lat, dx = (b.lon - a.lon) * k, dy = b.lat - a.lat;
    const len = dx * dx + dy * dy, t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    return Math.hypot(ax + t * dx, ay + t * dy) * rad * 6371000;
  }
  function distance(p, cables) {
    let best = Infinity, name = '';
    for (const c of cables) for (let i = 1; i < c.points.length; i++) {
      const d = toSegment(p, c.points[i - 1], c.points[i]);
      if (d < best) { best = d; name = c.name; }
    }
    return { metres: best, name };
  }
  // track: [{time (ms), lat, lon, sog, cog, heading}], oldest first.
  function check(track, cables) {
    let run = [];
    for (const p of track) {
      const near = distance(p, cables);
      if (near.metres <= NEAR && p.sog >= SLOW[0] && p.sog <= SLOW[1]) run.push({ ...p, near }); else run = [];
    }
    if (run.length < 3) return null;
    const minutes = (run[run.length - 1].time - run[0].time) / 60000;
    if (minutes < MINUTES) return null;
    // A hull pointing away from the direction of travel suggests drifting or dragging.
    const sideways = run.filter((p) => p.heading < 360 && p.cog < 360 && Math.abs(((p.heading - p.cog + 540) % 360) - 180) > 25).length;
    const last = run[run.length - 1];
    return { level: sideways > run.length / 2 ? 'Look now' : 'Watch', minutes: Math.round(minutes), cable: last.near.name, metres: Math.round(last.near.metres), sog: last.sog };
  }
  const api = { check, distance };
  if (typeof module !== 'undefined') module.exports = api; else root.Guard = api;
})(this);
