'use strict';
// ---------- working vehicles drawn from their side profiles, with wheel arches and real glazing ----------
// Slots match fleetModel in models.js: P paint, D dark, G glass, RL tail, HL head, WL warm lamps, AD side adverts.

function profileBody(width, L, top, arches, yb) { // top: [z, y] from nose to tail; arches: [z, radius]
  const s = new THREE.Shape(); s.moveTo(-L, yb);
  for (const [z, r] of arches) { s.lineTo(z - r, yb); s.absarc(z, yb, r, Math.PI, 0, true); }
  s.lineTo(L, yb);
  for (const [z, y] of top) s.lineTo(z, y);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: width - 0.1, curveSegments: 8, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 2 })
    .rotateY(-Math.PI / 2).translate((width - 0.1) / 2, 0, 0);
}
function sideGlass(width, points) { // [z, y] outline, proud of both flanks by a few millimetres
  const s = new THREE.Shape(points.map(p => new THREE.Vector2(p[0], p[1])));
  return new THREE.ExtrudeGeometry(s, { depth: width + 0.016, bevelEnabled: false }).rotateY(-Math.PI / 2).translate((width + 0.016) / 2, 0, 0);
}
function slopeGlass(width, z0, y0, z1, y1) { // windscreen or rear window laid along the line between two points
  const len = Math.hypot(z1 - z0, y1 - y0), a = Math.atan2(z1 - z0, y1 - y0), n = z1 < z0 ? 1 : -1;
  return new THREE.BoxGeometry(width, len, 0.03).rotateX(a).translate(0, (y0 + y1) / 2 + Math.abs(Math.sin(a)) * 0.035, (z0 + z1) / 2 + n * Math.cos(a) * 0.035);
}
function roadEnds(o, t, tailY, headY) { // bumpers, lamps, plates and mirrors every road vehicle carries
  const { D, RL, HL, WL, w, L } = o;
  D.push(rbox(t.wid * 0.96, 0.22, 0.16, 0, 0.46, -L), rbox(t.wid * 0.94, 0.24, 0.16, 0, 0.46, L - 0.02), rbox(t.wid * 0.5, 0.2, 0.05, 0, headY - 0.02, L + 0.02));
  WL.push(rbox(0.42, 0.12, 0.02, 0, 0.62, -L - 0.07));
  for (const k of [-1, 1]) {
    RL.push(rbox(0.13, 0.34, 0.06, k * w * 0.82, tailY, -L - 0.02));
    HL.push(rbox(0.34, 0.14, 0.06, k * w * 0.66, headY, L + 0.02));
  }
}

const ROAD_SHAPES = {
  van(t, o) {
    const { P, D, G, w, L } = o, W2 = t.wid;
    P.push(profileBody(W2, L, [[L, 0.82], [L - 0.14, 1.05], [L - 0.85, 1.22], [L - 1.5, 2.08], [L - 1.9, 2.22], [-L + 0.12, 2.22], [-L, 2.02]], [[-L * 0.64, 0.45], [L * 0.64, 0.45]], 0.36));
    G.push(slopeGlass(W2 * 0.86, L - 0.87, 1.27, L - 1.46, 2.02), sideGlass(W2, [[L - 1.15, 1.36], [L - 1.6, 1.96], [L - 2.1, 1.96], [L - 2.1, 1.36]]));
    for (const k of [-1, 1]) D.push(rbox(0.02, 1.55, 0.02, k * (w + 0.005), 1.2, L - 2.2), rbox(0.02, 0.03, t.len * 0.5, k * (w + 0.006), 1.3, -L * 0.45), rbox(0.14, 0.24, 0.1, k * (w + 0.1), 1.42, L - 1.02));
    D.push(rbox(0.02, 1.6, 0.02, 0, 1.3, -L - 0.005));
    roadEnds(o, t, 1.15, 0.78);
  },
  pickup(t, o) {
    const { P, D, G, w, L } = o, W2 = t.wid;
    P.push(profileBody(W2, L, [[L, 0.86], [L - 0.08, 1.06], [L - 1.25, 1.18], [L - 1.85, 1.82], [-0.3, 1.85], [-0.52, 1.18], [-L + 0.05, 1.18], [-L, 1.05]], [[-L * 0.64, 0.46], [L * 0.64, 0.46]], 0.42));
    G.push(slopeGlass(W2 * 0.84, L - 1.3, 1.22, L - 1.82, 1.78), sideGlass(W2, [[L - 1.5, 1.24], [L - 1.9, 1.74], [-0.28, 1.74], [-0.38, 1.24]]), slopeGlass(W2 * 0.72, -0.49, 1.3, -0.35, 1.74));
    D.push(rbox(W2 * 0.82, 0.02, L - 0.75, 0, 1.19, -(L + 0.55) / 2));
    for (const k of [-1, 1]) D.push(rbox(0.03, 0.54, 0.07, k * (w + 0.008), 1.49, 0.35), rbox(0.02, 0.62, 0.02, k * (w + 0.006), 0.86, -0.42), rbox(0.16, 0.2, 0.09, k * (w + 0.1), 1.28, L - 1.42), rbox(0.1, 0.1, t.len * 0.3, k * w * 0.98, 0.42, 0));
    roadEnds(o, t, 0.9, 0.84);
  },
  limo(t, o) {
    const { P, D, G, w, L } = o, W2 = t.wid;
    P.push(profileBody(W2, L, [[L, 0.68], [L - 0.12, 0.86], [L - 1.35, 0.99], [L - 2.1, 1.43], [-L + 1.55, 1.46], [-L + 0.85, 1.07], [-L + 0.1, 1.02], [-L, 0.82]], [[-L * 0.64, 0.43], [L * 0.64, 0.43]], 0.3));
    G.push(slopeGlass(W2 * 0.82, L - 1.42, 1.02, L - 2.06, 1.4), slopeGlass(W2 * 0.8, -L + 0.92, 1.1, -L + 1.5, 1.42), sideGlass(W2, [[L - 1.6, 1.04], [L - 2.14, 1.38], [-L + 1.6, 1.38], [-L + 1.1, 1.04]]));
    for (let z = -L + 2.2; z < L - 2.3; z += 0.95) for (const k of [-1, 1]) D.push(rbox(0.03, 0.36, 0.08, k * (w + 0.008), 1.21, z));
    roadEnds(o, t, 0.76, 0.66);
  },
  boxtruck(t, o) {
    const { P, D, G, WL, AD, w, L } = o, W2 = t.wid, cab = L - 2.05;
    P.push(profileBody(W2 * 0.96, L, [[L, 1.55], [L - 0.28, 2.42], [L - 0.55, 2.55], [cab, 2.55], [cab, 0.7], [-L, 0.7]], [[-L + 0.9, 0.54], [L - 1, 0.54]], 0.5));
    P.push(rbox(W2, 2.2, L + cab - 0.12, 0, 2.15, (cab - 0.12 - L) / 2));
    G.push(slopeGlass(W2 * 0.86, L - 0.02, 1.62, L - 0.27, 2.34), sideGlass(W2 * 0.96, [[L - 0.3, 1.66], [L - 0.48, 2.3], [cab + 0.35, 2.3], [cab + 0.35, 1.66]]));
    for (const k of [-1, 1]) { AD.push(new THREE.PlaneGeometry(L + cab - 0.9, 1.45).rotateY(k * Math.PI / 2).translate(k * (w + 0.012), 2.2, (cab - 0.12 - L) / 2)); D.push(rbox(0.1, 0.46, 0.14, k * (w + 0.14), 1.95, L - 0.55), rbox(0.08, 0.5, 1.9, k * w * 0.9, 0.72, -0.3)); WL.push(rbox(0.1, 0.05, 0.05, k * w * 0.92, 3.2, -L + 0.02)); }
    for (const x of [-w * 0.45, w * 0.45]) D.push(rbox(0.04, 2.0, 0.03, x, 2.15, -L + 0.02));
    D.push(rbox(W2 * 0.96, 0.05, 0.03, 0, 1.12, -L + 0.02));
    roadEnds(o, t, 0.86, 0.95);
  },
  bus(t, o) {
    const { P, D, G, WL, AD, w, L } = o, W2 = t.wid, decker = W.map.city === 'london' || W.map.city === 'hongkong', H = decker ? 4.15 : 3.1;
    P.push(profileBody(W2, L, [[L, H - 0.45], [L - 0.28, H], [-L + 0.22, H], [-L, H - 0.3]], [[-L + 1.4, 0.55], [-L + 2.7, 0.55], [L - 1.8, 0.55]], 0.42));
    for (const [y0, y1] of decker ? [[1.35, 2.25], [2.85, 3.65]] : [[1.45, 2.55]]) {
      G.push(sideGlass(W2, [[-L + 0.45, y0], [-L + 0.45, y1], [L - 0.3, y1], [L - 0.3, y0]]));
      G.push(rbox(W2 * 0.9, y1 - y0 + 0.1, 0.05, 0, (y0 + y1) / 2, L + 0.005), rbox(W2 * 0.74, y1 - y0 - 0.15, 0.05, 0, (y0 + y1) / 2 + 0.05, -L - 0.005));
      for (let z = -L + 1.8; z < L - 0.9; z += 1.38) for (const k of [-1, 1]) P.push(rbox(0.03, y1 - y0 + 0.04, 0.09, k * (w + 0.012), (y0 + y1) / 2, z));
    }
    for (const k of [-1, 1]) { D.push(rbox(0.03, 1.9, 1.0, k * (w + 0.006), 1.38, L - 1.0), rbox(0.14, 0.4, 0.12, k * (w + 0.12), 2.2, L - 0.12)); if (decker) AD.push(new THREE.PlaneGeometry(t.len * 0.55, 0.46).rotateY(k * Math.PI / 2).translate(k * (w + 0.02), 2.55, -0.4)); }
    D.push(rbox(W2 * 0.6, 0.16, t.len * 0.36, 0, H + 0.08, -L * 0.3));
    WL.push(rbox(W2 * 0.6, 0.22, 0.04, 0, H - 0.28, L + 0.02), rbox(W2 * 0.34, 0.18, 0.04, 0, H - 0.3, -L - 0.02));
    for (let row = 0; row < 5; row++) D.push(rbox(W2 * 0.55, 0.04, 0.04, 0, 0.7 + row * 0.1, -L - 0.015));
    roadEnds(o, t, 1.05, 0.95);
  },
};
