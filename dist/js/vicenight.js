'use strict';
// ---------- New York and Miami after dark: their own skies and colour on the wet street ----------
// Loaded after canyon.js and before main.js, which reads the map's time of day.
const VICE = {
  nyc: {
    tod: { name: 'New York Night', wet: 0.75, rain: 0, tr: 1.02, tg: 0.99, tb: 1.07, lr: 0.006, lg: 0.006, lb: 0.018, con: 1.12, el: 0.5, az: 3.9, top: '#010207', mid: '#060a1e', hor: '#221a3c', sun: '#8c9cff', sunI: 0.35, hemiS: '#33418c', hemiG: '#2c1c30', hemiI: 0.5, fog: '#0b0c20', fogD: 0.0016, night: 1, win: 1.65, lamp: 1, exp: 1.08 },
  },
  miami: {
    tod: { name: 'Miami Evening', wet: 0.65, rain: 0, tr: 1.06, tg: 0.94, tb: 1.12, lr: 0.016, lg: 0.006, lb: 0.036, con: 1.08, el: 0.055, az: 2.8, top: '#180c3d', mid: '#642b8e', hor: '#f258a0', sun: '#ff96c2', sunI: 1.55, hemiS: '#b46cf0', hemiG: '#282246', hemiI: 0.72, fog: '#5e2872', fogD: 0.00145, night: 0.68, win: 1.48, lamp: 0.92, exp: 1.08 },
  },
};
for (const id in VICE) { const map = MAPS.find(m => m.id === id); map.tod = TODS.push(VICE[id].tod) - 1; }

// Wet paving carries the light from the street lamps and the rebuilt hotel trim.
LOOK.miami.walk = 0.3;
LOOK.nyc.walk = 0.4;
