/* global Guard */
const $ = (id) => document.getElementById(id);
let cables = [], timer = null;
const tracks = new Map();
const card = (text) => { const d = document.createElement('div'); d.className = 'card'; d.textContent = text; return d; };
function report(note) {
  const found = [];
  for (const [mmsi, track] of tracks) { const r = Guard.check(track, cables); if (r) found.push({ mmsi, ...r }); }
  found.sort((a, b) => (a.level === 'Look now' ? -1 : 1) - (b.level === 'Look now' ? -1 : 1));
  $('out').replaceChildren(...found.map((r) => card(`${r.level}: ship ${r.mmsi} has moved slowly (${r.sog} knots) within ${r.metres} m of ${r.cable} for ${r.minutes} minutes.`)));
  $('status').textContent = `${tracks.size} ships, ${found.length} flagged. ${note}`;
}
function stop() { clearInterval(timer); timer = null; tracks.clear(); $('out').replaceChildren(); }
$('demo').onclick = () => {
  stop();
  cables = [{ name: 'a made-up cable', points: [{ lat: 60, lon: 24 }, { lat: 60, lon: 26 }] }];
  [[111111111, 3, 180], [222222222, 4, 90], [333333333, 14, 90]].forEach(([id, sog, heading], n) => tracks.set(id, [0, 5, 10, 15].map((m) => ({ time: m * 60000, lat: 60.001 + n / 1e4, lon: 25 + m / 1000, sog, cog: 90, heading }))));
  report('This example is made up.');
};
async function getCables() {
  const q = '[out:json][timeout:60];(way["seamark:type"="cable_submarine"](59,22,61,28);way["man_made"="submarine_cable"](59,22,61,28););out geom;';
  const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: q }) });
  if (!res.ok) throw new Error('cables ' + res.status);
  return (await res.json()).elements.filter((e) => e.geometry).map((e) => ({ name: e.tags?.name || 'an unnamed cable', points: e.geometry }));
}
async function poll() {
  try {
    const res = await fetch('https://meri.digitraffic.fi/api/ais/v1/locations?latitude=60&longitude=25&radius=150');
    if (!res.ok) throw new Error('ships ' + res.status);
    for (const f of (await res.json()).features) {
      const p = f.properties, track = tracks.get(f.mmsi) || [], time = p.timestampExternal;
      if (track.length && track[track.length - 1].time === time) continue;
      if (Date.now() - time > 600000) continue;
      track.push({ time, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], sog: p.sog, cog: p.cog, heading: p.heading });
      tracks.set(f.mmsi, track.slice(-60));
    }
    if (timer) report(`Watching ${cables.length} cable pieces. Updated ${new Date().toLocaleTimeString()}.`);
  } catch (err) { console.error(err); $('status').textContent = 'A data server did not answer. It will try again in a minute.'; }
}
$('live').onclick = async () => {
  stop(); $('status').textContent = 'Loading cables...';
  try { cables = await getCables(); } catch (err) { console.error(err); return ($('status').textContent = 'Could not load cable data. Try again in a minute.'); }
  if (!cables.length) return ($('status').textContent = 'No cable data was returned.');
  timer = setInterval(poll, 60000); poll();
};
