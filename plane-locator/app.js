/* global Doppler */
const $ = (id) => document.getElementById(id);
const num = (id) => Number($(id).value);
let points = [];
function sample() {
  points = [];
  for (let t = 0; t <= 80; t += 2) points.push([t, Doppler.heard(t, 110, 3000, 1500, 120, 1000) + Math.sin(t * 7) * 0.4]);
  Object.entries({ speed: 233, height: 1000, lat: 12.95, lon: 77.66, heading: 90 }).forEach(([k, v]) => { $(k).value = v; });
  $('list').value = points.map(([t, f]) => `${t},${f.toFixed(1)}`).join('\n');
  solve(' This example is made up.');
}
function solve(note = '') {
  points = $('list').value.trim().split('\n').map((l) => l.split(',').map(Number)).filter((p) => p.length === 2 && p[0] >= 0 && p[1] > 0);
  const speed = num('speed') * 0.514444, height = num('height');
  if (points.length < 8 || !(speed > 0 && speed < 300) || !(height > 0)) return ($('status').textContent = 'Need at least 8 "seconds,hertz" lines, a plane speed and a height.');
  draw();
  const r = Doppler.fit(points, speed, height), here = { lat: num('lat'), lon: num('lon') };
  const spot = (turn) => { const p = Doppler.move(Doppler.move(here, num('heading'), r.along), num('heading') + turn, r.side); return `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`; };
  $('status').textContent = `Listener was about ${Math.round(r.side)} m to the side of the flight path. Typical pitch error ${r.err.toFixed(1)} Hz.${r.err > 3 ? ' That is a poor fit, so do not trust it.' : ''}${note}`;
  $('out').replaceChildren(...[['Right of the path', 90], ['Left of the path', -90]].map(([name, turn]) => { const d = document.createElement('div'); d.className = 'card'; d.textContent = `${name}: ${spot(turn)}`; return d; }));
}
function draw() {
  const g = $('chart').getContext('2d'), { width: w, height: h } = $('chart');
  g.clearRect(0, 0, w, h);
  if (!points.length) return;
  const fs = points.map((p) => p[1]), lo = Math.min(...fs) - 5, hi = Math.max(...fs) + 5, end = Math.max(...points.map((p) => p[0])) || 1;
  g.fillStyle = '#5ee0ff';
  points.forEach(([t, f]) => g.fillRect((t / end) * (w - 6), h - 6 - ((f - lo) / (hi - lo)) * (h - 6), 6, 6));
}
$('sample').onclick = sample;
$('run').onclick = () => solve();
$('file').onchange = async () => {
  const file = $('file').files[0]; if (!file) return;
  if (file.size > 30e6) return ($('status').textContent = 'Please use a recording under 30 MB.');
  $('status').textContent = 'Reading the recording...';
  try {
    const audio = await new AudioContext().decodeAudioData(await file.arrayBuffer());
    points = Doppler.pitches(audio.getChannelData(0), audio.sampleRate);
    $('list').value = points.map(([t, f]) => `${t.toFixed(2)},${f}`).join('\n');
    draw(); $('status').textContent = 'Check the dots form a smooth falling curve. Delete bad lines, fill in the plane details, then press Find.';
  } catch { $('status').textContent = 'Could not read that file. Try WAV or MP3.'; }
};
