'use strict';
// ---------- New York and Miami after dark: their own skies, neon over every shopfront, colour on the wet street ----------
// Loaded after canyon.js and before main.js, which reads the map's time of day.
const VICE = {
  nyc: {
    tod: { name: 'New York Night', wet: 0.75, rain: 0, tr: 1.02, tg: 0.99, tb: 1.07, lr: 0.006, lg: 0.006, lb: 0.018, con: 1.12, el: 0.5, az: 3.9, top: '#010207', mid: '#060a1e', hor: '#221a3c', sun: '#8c9cff', sunI: 0.35, hemiS: '#33418c', hemiG: '#2c1c30', hemiI: 0.5, fog: '#0b0c20', fogD: 0.0016, night: 1, win: 1.65, lamp: 1, exp: 1.08 },
    neon: ['#ff2f7a', '#28d6ff', '#ffb52e', '#8a5cff'], every: 0.75,
  },
  miami: {
    tod: { name: 'Miami Night', wet: 0.7, rain: 0, tr: 1.05, tg: 0.97, tb: 1.09, lr: 0.012, lg: 0.006, lb: 0.03, con: 1.1, el: 0.05, az: 2.8, top: '#050524', mid: '#28105c', hor: '#e0348a', sun: '#ff6ab4', sunI: 0.8, hemiS: '#8a48e0', hemiG: '#123c4a', hemiI: 0.68, fog: '#33124c', fogD: 0.0015, night: 0.92, win: 1.55, lamp: 0.95, exp: 1.05 },
    neon: ['#ff2fa0', '#1ff0e0', '#ff7ad0', '#48b8ff'], every: 1,
  },
};
for (const id in VICE) { const map = MAPS.find(m => m.id === id); map.tod = TODS.push(VICE[id].tod) - 1; }

kitBuilder = (base => function (scene) {
  const b = base(scene), look = VICE[W.map.city];
  if (!look) return b;
  const put = b.put.bind(b), tube = new THREE.BoxGeometry(1, 1, 1);
  const soft = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 63); g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#666'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }, { repeat: false });
  look.neon.forEach((hex, i) => {
    b.def('vice' + i, tube, new THREE.MeshBasicMaterial({ color: C(hex).multiplyScalar(2.6) }));
    b.def('vicePool' + i, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, color: C(hex).multiplyScalar(0.55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }), { order: 3 });
  });
  let bay = 0;
  b.put = (s, key, x, y, z, a, sx, sy, sz, color) => {
    put(s, key, x, y, z, a, sx, sy, sz, color);
    if (key !== 'storefront') return;
    const block = Math.floor(s / 13), k = (block * 7 + (x * x + z * z > 900000 ? 1 : 3)) % look.neon.length;
    if ((block * 31) % 100 >= look.every * 100) return;
    const nx = Math.sin(a), nz = Math.cos(a), at = (out, h, key2, w, t, d) => put(s, key2, x + nx * out, h, z + nz * out, a, w, t, d);
    at(0.52, 3.2, 'vice' + k, 2.9, 0.085, 0.085);
    at(0.5, 0.16, 'vice' + ((k + 1) % look.neon.length), 2.9, 0.035, 0.035);
    if (bay % 4 === 0) { // an upright tube up the facade, and its colour on the pavement
      put(s, 'vice' + k, x + nx * 0.6 + nz * 1.55, 8.4, z + nz * 0.6 - nx * 1.55, a, 0.09, 9.6, 0.09);
    }
    if (bay++ % 2 === 0) at(2.4, 0.18, 'vicePool' + k, 7, 1, 6);
  };
  return b;
})(kitBuilder);

// wet dark paving, and Ocean Drive hotels with rooms behind the glass and a lit outline
LOOK.miami.walk = 0.3; LOOK.nyc.walk = 0.4;
decoHotel = (base => function (t, k) {
  base(t, k);
  const floors = 3 + (k * 7 % 3), h = floors * 3.5 + 1.2, neon = ['neonPink', 'neonCyan', 'amber'][(k + 1) % 3];
  for (let f = 0; f < floors; f++) for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
    const x = side * (3.1 + i * 1.75), y = f * 3.5 + 2.1;
    t.box('steel', 1.45, 2.05, 0.08, x, y, 2.54);
    t.box((f * 5 + i * 3 + k + side) % 7 < 3 ? 'lit' : 'dark', 1.22, 1.8, 0.06, x, y, 2.6);
    t.box('white', 0.06, 1.8, 0.04, x, y, 2.65);
  }
  for (const x of [-11.6, 11.6]) t.box(neon, 0.11, h, 0.11, x, h / 2, 3.2);
  t.box(neon, 23.3, 0.11, 0.11, 0, h + 0.55, 2.6);
})(decoHotel);
