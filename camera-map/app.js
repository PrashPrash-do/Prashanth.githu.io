/* global L, Route */
const $ = (id) => document.getElementById(id);
const map = L.map('map').setView([12.9756, 77.6068], 15); // MG Road, Bengaluru
const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
const layer = L.layerGroup().addTo(map);
let ends = [], job = 0;

const say = (text) => { $('status').textContent = text; };
const dot = (p, color, radius) => L.circleMarker(p, { radius, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }).addTo(layer);

function reset() {
  ends = []; job++;
  layer.clearLayers(); $('result').replaceChildren();
  if (!map.hasLayer(tiles)) tiles.addTo(map);
  say('Tap the map to set your start.');
}

function draw(data, start, end) {
  layer.clearLayers();
  const found = Route.routes(data, start, end);
  if (!found) return say('No walking route found there. Tap Start again and pick points on streets.');
  const line = (r, color, weight) => L.polyline(r.path.map((id) => data.points.get(id)), { color, weight }).addTo(layer);
  line(found.short, '#d6336c', 9); line(found.quiet, '#1c7ed6', 4);
  data.cameras.forEach((c) => dot(c, '#111', 5));
  dot(start, '#2b8a3e', 9); dot(end, '#e8590c', 9);
  $('result').replaceChildren(...[['Shortest', found.short, '#d6336c'], ['Fewer cameras', found.quiet, '#1c7ed6']].map(([name, r, color]) => {
    const box = document.createElement('div');
    box.style.borderColor = color;
    const min = Math.max(1, Math.round(r.length / 80));
    box.textContent = `${name}: ${Math.round(r.length)} m, about ${min} min, passes ${r.seen.size} mapped camera${r.seen.size === 1 ? '' : 's'}.`;
    return box;
  }));
  say(found.quiet.seen.size === found.short.seen.size ? 'No route with fewer cameras was found.' : 'Done. Compare the two routes below.');
}

async function load(start, end) {
  const mine = ++job;
  const pad = 0.004;
  const box = [Math.min(start.lat, end.lat) - pad, Math.min(start.lng, end.lng) - pad, Math.max(start.lat, end.lat) + pad, Math.max(start.lng, end.lng) + pad].map((n) => n.toFixed(5)).join(',');
  const query = `[out:json][timeout:25];(way["highway"]["highway"!~"motorway|trunk|construction|proposed"]["foot"!="no"]["access"!~"private|no"](${box});)->.w;.w out body;node(w.w);out skel;nwr["man_made"="surveillance"](${box});out center;`;
  say('Loading streets and cameras. This can take a few seconds.');
  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(res.status);
    const json = await res.json();
    if (json.remark) throw new Error(json.remark);
    if (mine !== job) return;
    draw(Route.build(json.elements), { lat: start.lat, lon: start.lng }, { lat: end.lat, lon: end.lng });
  } catch (err) {
    console.error(err);
    if (mine === job) say('The map data server did not answer. Wait a minute, tap Start again and retry.');
  }
}

map.on('click', (e) => {
  if (demoStreets.getLayers().length) return $('reset').onclick(); // leave the example first
  if (ends.length === 2) reset();
  if (ends.length === 0 && map.getZoom() < 13) return say('Zoom in closer first.');
  if (ends.length === 1 && map.distance(ends[0], e.latlng) > 3000) return say('That is too far. Pick an end within 3 km.');
  ends.push(e.latlng);
  dot(e.latlng, ends.length === 1 ? '#2b8a3e' : '#e8590c', 9);
  if (ends.length === 1) say('Now tap your end point.'); else load(...ends);
});

// A made-up street grid with made-up cameras, so the idea can be seen without any download.
$('demo').onclick = () => {
  reset();
  map.removeLayer(tiles);
  const elements = [], size = 7, id = (r, c) => r * size + c + 1;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) elements.push({ type: 'node', id: id(r, c), lat: r * 0.001, lon: c * 0.001 });
  for (let i = 0; i < size; i++) {
    elements.push({ type: 'way', id: 100 + i, tags: { highway: 'path' }, nodes: [...Array(size)].map((_, c) => id(i, c)) });
    elements.push({ type: 'way', id: 200 + i, tags: { highway: 'path' }, nodes: [...Array(size)].map((_, r) => id(r, i)) });
  }
  [[0, 2], [0, 4], [2, 2], [3, 3], [4, 4], [5, 1]].forEach(([r, c], i) => elements.push({ type: 'node', id: 1000 + i, lat: r * 0.001, lon: c * 0.001, tags: { man_made: 'surveillance' } }));
  const data = Route.build(elements);
  data.graph.forEach((_, n) => data.graph.get(n).forEach((e) => L.polyline([data.points.get(n), data.points.get(e.to)], { color: '#fff', weight: 14, interactive: false }).addTo(map).addTo(demoStreets)));
  map.fitBounds([[0, 0], [0.006, 0.006]], { padding: [30, 30] });
  draw(data, { lat: 0, lon: 0 }, { lat: 0, lon: 0.006 });
  demoStreets.eachLayer((l) => l.bringToBack());
  $('status').textContent += ' This example is made up.';
};
const demoStreets = L.layerGroup().addTo(map);
$('reset').onclick = () => { demoStreets.clearLayers(); map.setView([12.9756, 77.6068], 15); reset(); };
