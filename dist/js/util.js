'use strict';
// ---------- shared helpers ----------
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const C = h => new THREE.Color(h).convertSRGBToLinear();
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
let _seed = 20261207;
const rnd = () => { _seed = (_seed * 1664525 + 1013904223) >>> 0; return _seed / 4294967296; };
const rng = (a, b) => a + (b - a) * rnd();
const sgnpow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);

// smooth 1D profile through [z,value] keys (cubic hermite)
function prof(pts) {
  const n = pts.length, m = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    m.push((b[1] - a[1]) / (b[0] - a[0] || 1));
  }
  return z => {
    if (z <= pts[0][0]) return pts[0][1];
    if (z >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (pts[i + 1][0] < z) i++;
    const p0 = pts[i], p1 = pts[i + 1], h = p1[0] - p0[0], t = (z - p0[0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p0[1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * p1[1] + (t3 - t2) * h * m[i + 1];
  };
}

// merge geometries (position+normal, optional per-geometry colour)
function mergeGeos(list, colors) {
  let n = 0;
  const gs = list.map(g => { g = g.index ? g.toNonIndexed() : g; n += g.attributes.position.count; return g; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), Cc = colors ? new Float32Array(n * 3) : null;
  let o = 0;
  gs.forEach((g, gi) => {
    const c = g.attributes.position.count;
    P.set(g.attributes.position.array, o * 3);
    N.set(g.attributes.normal.array, o * 3);
    if (Cc) { const col = colors[gi]; for (let i = 0; i < c; i++) { Cc[(o + i) * 3] = col.r; Cc[(o + i) * 3 + 1] = col.g; Cc[(o + i) * 3 + 2] = col.b; } }
    o += c;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (Cc) out.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
  return out;
}

// ---------- canvas texture helpers ----------
function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = opts.linear ? THREE.LinearEncoding : THREE.sRGBEncoding;
  if (opts.repeat !== false) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = opts.aniso || 4;
  return t;
}
function noiseFill(x, w, h, base, amp, density = 1) {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  const n = (w * h * density) | 0;
  for (let i = 0; i < n; i++) {
    const v = (rnd() - 0.5) * amp;
    x.fillStyle = v > 0 ? `rgba(255,255,255,${v / 255})` : `rgba(0,0,0,${-v / 255})`;
    x.fillRect((rnd() * w) | 0, (rnd() * h) | 0, 1 + (rnd() * 2 | 0), 1 + (rnd() * 2 | 0));
  }
}
