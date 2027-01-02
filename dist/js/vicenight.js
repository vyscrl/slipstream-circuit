'use strict';
// ---------- New York and Miami after dark: their own skies and colour on the wet street ----------
// Loaded after canyon.js and before main.js, which reads the map's time of day.
const VICE = {
  nyc: {
    tod: { name: 'New York Night', wet: 0.75, rain: 0, tr: 1.02, tg: 0.99, tb: 1.07, lr: 0.006, lg: 0.006, lb: 0.018, con: 1.12, el: 0.5, az: 3.9, top: '#060d26', mid: '#13224e', hor: '#4b345c', sun: '#a8b8ff', sunI: 0.4, hemiS: '#4d68c4', hemiG: '#2e1f34', hemiI: 0.58, fog: '#12162e', fogD: 0.00145, night: 0.94, win: 1.65, lamp: 1, exp: 1.10 },
  },
  miami: {
    tod: { name: 'Miami Evening', wet: 0.65, rain: 0, tr: 1.06, tg: 0.94, tb: 1.12, lr: 0.016, lg: 0.006, lb: 0.036, con: 1.08, el: 0.055, az: 2.8, top: '#180c3d', mid: '#642b8e', hor: '#f258a0', sun: '#ff96c2', sunI: 1.55, hemiS: '#b46cf0', hemiG: '#282246', hemiI: 0.72, fog: '#5e2872', fogD: 0.00145, night: 0.68, win: 1.48, lamp: 0.92, exp: 1.08 },
  },
  hongkong: {
    tod: { name: 'Harbour Rain', wet: 0.85, rain: 0.42, tr: 1.0, tg: 1.02, tb: 1.05, lr: 0.002, lg: 0.005, lb: 0.008, con: 1.07, el: 0.28, az: 3.8, top: '#05091a', mid: '#12283e', hor: '#2c485a', sun: '#88f0e4', sunI: 0.28, hemiS: '#386e7c', hemiG: '#22202c', hemiI: 0.58, fog: '#162836', fogD: 0.0032, night: 0.95, win: 1.58, lamp: 0.95, exp: 1.12 },
  },
  london: {
    tod: { name: 'London Drizzle', wet: 0.72, rain: 0.24, tr: 1.01, tg: 1.0, tb: 1.04, lr: 0.003, lg: 0.004, lb: 0.008, con: 1.05, el: 0.12, az: 3.9, top: '#0b1428', mid: '#263452', hor: '#6e5c68', sun: '#b0b8d8', sunI: 0.32, hemiS: '#5a6e98', hemiG: '#2e2a28', hemiI: 0.62, fog: '#283246', fogD: 0.0028, night: 0.82, win: 1.4, lamp: 0.92, exp: 1.1 },
  },
};
for (const id in VICE) { const map = MAPS.find(m => m.id === id); map.tod = TODS.push(VICE[id].tod) - 1; }

// Wet paving carries the light from the street lamps and the rebuilt hotel trim.
LOOK.miami.walk = 0.3;
LOOK.nyc.walk = 0.4;
