// Street graph and Dijkstra routing. Works in the browser and in Node (for the test).
(function (root) {
  const RANGE = 30;      // metres: a camera this close to a street can probably see it
  const PENALTY = 600;   // extra metres a walker will accept to avoid one watched stretch

  const rad = Math.PI / 180;
  function metres(a, b) {
    const x = (b.lon - a.lon) * rad * Math.cos((a.lat + b.lat) / 2 * rad);
    const y = (b.lat - a.lat) * rad;
    return Math.hypot(x, y) * 6371000;
  }

  // Distance in metres from point p to the line a-b (flat-earth, fine for one street).
  function toSegment(p, a, b) {
    const k = Math.cos(p.lat * rad);
    const ax = (a.lon - p.lon) * k, ay = a.lat - p.lat;
    const dx = (b.lon - a.lon) * k, dy = b.lat - a.lat;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    return Math.hypot(ax + t * dx, ay + t * dy) * rad * 6371000;
  }

  // elements: Overpass JSON with street ways, their nodes, and camera features.
  function build(elements) {
    const points = new Map(), graph = new Map(), cameras = [];
    for (const e of elements) {
      if (e.type === 'node') points.set(e.id, { lat: e.lat, lon: e.lon });
      if (e.tags && e.tags.man_made === 'surveillance' && e.tags['surveillance:type'] !== 'guard') {
        const at = e.center || e;
        if (at.lat !== undefined) cameras.push({ id: e.type + e.id, lat: at.lat, lon: at.lon });
      }
    }
    for (const way of elements) {
      if (way.type !== 'way' || !way.tags || !way.tags.highway) continue;
      for (let i = 1; i < way.nodes.length; i++) {
        const u = way.nodes[i - 1], v = way.nodes[i], a = points.get(u), b = points.get(v);
        if (!a || !b) continue;
        const length = metres(a, b);
        const seen = cameras.filter((c) => toSegment(c, a, b) <= RANGE).map((c) => c.id);
        if (!graph.has(u)) graph.set(u, []);
        if (!graph.has(v)) graph.set(v, []);
        graph.get(u).push({ to: v, length, seen });
        graph.get(v).push({ to: u, length, seen });
      }
    }
    return { points, graph, cameras };
  }

  // Nodes of the biggest connected piece, so a click never snaps to a cut-off path.
  function mainNodes(graph) {
    const done = new Set();
    let best = [];
    for (const start of graph.keys()) {
      if (done.has(start)) continue;
      const part = [start];
      done.add(start);
      for (let i = 0; i < part.length; i++) {
        for (const e of graph.get(part[i])) if (!done.has(e.to)) { done.add(e.to); part.push(e.to); }
      }
      if (part.length > best.length) best = part;
    }
    return best;
  }

  function nearest(data, nodes, p) {
    let best = null, d = Infinity;
    for (const id of nodes) {
      const m = metres(p, data.points.get(id));
      if (m < d) { d = m; best = id; }
    }
    return { id: best, away: d };
  }

  // Dijkstra with a binary heap.
  function dijkstra(graph, from, to, cost) {
    const dist = new Map([[from, 0]]), prev = new Map(), heap = [[0, from]];
    const push = (item) => {
      let i = heap.push(item) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= item[0]) break;
        heap[i] = heap[p]; i = p;
      }
      heap[i] = item;
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= last[0]) break;
          heap[i] = heap[c]; i = c;
        }
        heap[i] = last;
      }
      return top;
    };
    while (heap.length) {
      const [d, u] = pop();
      if (u === to) break;
      if (d > dist.get(u)) continue;
      for (const e of graph.get(u) || []) {
        const next = d + cost(e);
        if (next < (dist.has(e.to) ? dist.get(e.to) : Infinity)) {
          dist.set(e.to, next);
          prev.set(e.to, { from: u, edge: e });
          push([next, e.to]);
        }
      }
    }
    if (!dist.has(to)) return null;
    const path = [to], seen = new Set();
    let length = 0;
    for (let n = to; n !== from; n = prev.get(n).from) {
      const { from: f, edge } = prev.get(n);
      length += edge.length;
      edge.seen.forEach((c) => seen.add(c));
      path.push(f);
    }
    return { path: path.reverse(), length, seen };
  }

  function routes(data, start, end) {
    const nodes = mainNodes(data.graph);
    const a = nearest(data, nodes, start), b = nearest(data, nodes, end);
    if (a.id === null || a.away > 300 || b.away > 300) return null;
    const short = dijkstra(data.graph, a.id, b.id, (e) => e.length);
    let quiet = dijkstra(data.graph, a.id, b.id, (e) => e.length + PENALTY * e.seen.length);
    if (quiet.seen.size > short.seen.size || (quiet.seen.size === short.seen.size && quiet.length > short.length)) quiet = short;
    return { short, quiet };
  }

  const api = { build, routes, metres };
  if (typeof module !== 'undefined') module.exports = api; else root.Route = api;
})(this);
