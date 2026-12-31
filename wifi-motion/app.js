const $ = (id) => document.getElementById(id);
let rows = [];
function parse(text) {
  const lines = text.trim().split(/\r?\n/), head = lines.shift().split(',');
  const s = head.indexOf('state'), t = head.indexOf('last_changed');
  if (s < 0 || t < 0) return [];
  return lines.map((l) => l.split(',')).filter((c) => c[s] && !isNaN(c[s])).map((c) => [Date.parse(c[t]), Number(c[s])]).filter((r) => !isNaN(r[0])).sort((a, b) => a[0] - b[0]);
}
function draw() {
  const limit = Number($('limit').value), g = $('chart').getContext('2d'), { width: w, height: h } = $('chart');
  $('limitOut').textContent = limit.toFixed(2);
  g.clearRect(0, 0, w, h);
  if (rows.length < 2) return;
  const first = rows[0][0], span = rows[rows.length - 1][0] - first || 1, top = Math.max(1, ...rows.map((r) => r[1]));
  const y = (v) => h - (v / top) * (h - 10);
  g.strokeStyle = '#5ee0ff'; g.beginPath();
  rows.forEach(([t, v], i) => g[i ? 'lineTo' : 'moveTo'](((t - first) / span) * w, y(v))); g.stroke();
  g.strokeStyle = '#ff8f8f'; g.beginPath(); g.moveTo(0, y(limit)); g.lineTo(w, y(limit)); g.stroke();
  const found = [];
  for (const [t, v] of rows) {
    if (v < limit) continue;
    const last = found[found.length - 1];
    if (last && t - last[1] <= 10000) { last[1] = t; last[2] = Math.max(last[2], v); } else found.push([t, t, v]);
  }
  $('status').textContent = `${found.length} motion event${found.length === 1 ? '' : 's'} in ${rows.length} readings.`;
  $('out').replaceChildren(...found.slice(0, 50).map(([a, b, p]) => { const d = document.createElement('div'); d.className = 'card'; d.textContent = `${new Date(a).toLocaleString()}: lasted ${Math.round((b - a) / 1000)} s, peak ${p.toFixed(2)}`; return d; }));
}
function show(text) { rows = parse(text); $('out').replaceChildren(); if (rows.length < 2) $('status').textContent = 'That file has no state and last_changed readings.'; draw(); }
$('sample').onclick = async () => show(await (await fetch('sample.csv')).text());
$('file').onchange = async () => $('file').files[0] && show(await $('file').files[0].text());
$('limit').oninput = draw;
