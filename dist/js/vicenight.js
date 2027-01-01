'use strict';
// ---------- New York and Miami after dark: their own skies and colour on the wet street ----------
// Loaded after canyon.js and before main.js, which reads the map's time of day.
const VICE = {
  nyc: {
    tod: { name: 'New York Night', wet: 0.75, rain: 0, tr: 1.02, tg: 0.99, tb: 1.07, lr: 0.006, lg: 0.006, lb: 0.018, con: 1.12, el: 0.5, az: 3.9, top: '#010207', mid: '#060a1e', hor: '#221a3c', sun: '#8c9cff', sunI: 0.35, hemiS: '#33418c', hemiG: '#2c1c30', hemiI: 0.5, fog: '#0b0c20', fogD: 0.0016, night: 1, win: 1.65, lamp: 1, exp: 1.08 },
  },
  miami: {
    tod: { name: 'Miami Night', wet: 0.7, rain: 0, tr: 1.05, tg: 0.97, tb: 1.09, lr: 0.012, lg: 0.006, lb: 0.03, con: 1.1, el: 0.05, az: 2.8, top: '#050524', mid: '#28105c', hor: '#e0348a', sun: '#ff6ab4', sunI: 0.8, hemiS: '#8a48e0', hemiG: '#123c4a', hemiI: 0.68, fog: '#33124c', fogD: 0.0015, night: 0.92, win: 1.55, lamp: 0.95, exp: 1.05 },
  },
};
for (const id in VICE) { const map = MAPS.find(m => m.id === id); map.tod = TODS.push(VICE[id].tod) - 1; }

// Wet paving carries the light from the street lamps and the rebuilt hotel trim.
LOOK.miami.walk = 0.3;
LOOK.nyc.walk = 0.4;
