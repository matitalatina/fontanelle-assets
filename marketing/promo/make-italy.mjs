// Generate an accurate Italy outline (Natural Earth 50m via world-atlas)
// as SVG paths in src/italy-paths.json. Run: node make-italy.mjs
import {readFileSync, writeFileSync} from 'node:fs';
import {feature} from 'topojson-client';

const topo = JSON.parse(
  readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'),
);
const countries = feature(topo, topo.objects.countries);
const italy = countries.features.find((f) => f.id === '380');
if (!italy) throw new Error('Italy (380) not found');

const polys =
  italy.geometry.type === 'Polygon'
    ? [italy.geometry.coordinates]
    : italy.geometry.coordinates;

// Project lon/lat -> xy, correcting longitude by cos(mean latitude).
const all = polys.flat(2);
const lons = all.map((c) => c[0]);
const lats = all.map((c) => c[1]);
const minLon = Math.min(...lons);
const maxLon = Math.max(...lons);
const minLat = Math.min(...lats);
const maxLat = Math.max(...lats);
const kx = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180));
const W = 460;
const scale = W / ((maxLon - minLon) * kx);
const H = Math.round((maxLat - minLat) * scale);
const proj = ([lon, lat]) => [
  (lon - minLon) * kx * scale,
  (maxLat - lat) * scale,
];

// Douglas-Peucker simplification (tolerance in px).
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0];
  const [bx, by] = pts[pts.length - 1];
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  let maxD = 0;
  let idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d =
      Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD <= tol) return [pts[0], pts[pts.length - 1]];
  return [
    ...simplify(pts.slice(0, idx + 1), tol).slice(0, -1),
    ...simplify(pts.slice(idx), tol),
  ];
}

const paths = [];
for (const poly of polys) {
  for (const ring of poly) {
    // Rings are closed (first == last point), which breaks Douglas-Peucker:
    // drop the duplicate and rotate to start at the northernmost point.
    let ringPts = ring.map(proj);
    const first = ringPts[0];
    const last = ringPts[ringPts.length - 1];
    if (first[0] === last[0] && first[1] === last[1]) ringPts = ringPts.slice(0, -1);
    const northIdx = ringPts.reduce(
      (best, p, i) => (p[1] < ringPts[best][1] ? i : best),
      0,
    );
    ringPts = [...ringPts.slice(northIdx), ...ringPts.slice(0, northIdx)];
    const pts = simplify(ringPts, 1.1);
    if (pts.length < 4) continue;
    // Skip tiny islets: keep only rings with a meaningful bounding box.
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    if (Math.max(...xs) - Math.min(...xs) < 7 && Math.max(...ys) - Math.min(...ys) < 7)
      continue;
    paths.push(
      'M' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L') + ' Z',
    );
  }
}

writeFileSync(
  'src/italy-paths.json',
  JSON.stringify({width: W, height: H, paths}, null, 1),
);
console.log(`Italy: ${paths.length} rings, viewBox 0 0 ${W} ${H}`);
