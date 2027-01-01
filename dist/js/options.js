'use strict';
// ---------- saved settings: read by main.js and runs.js before anything is built ----------
const OPT = (() => {
  const values = { units: 'mph', camera: 'auto', quality: 'auto', time: 'route', leg: 3, volume: 1, map: true, trip: true, alerts: true, fps: false };
  try { Object.assign(values, JSON.parse(localStorage.getItem('visceralOptions')) || {}); } catch (e) {}
  values.save = () => { try { localStorage.setItem('visceralOptions', JSON.stringify(values)); } catch (e) {} };
  // the pinned time of day as a TODS index, or null for the route's own
  values.tod = () => (values.time === 'route' ? null : +values.time);
  return values;
})();

{ // the volume setting sits on top of the game's own master level
  const init = Sound.prototype.init;
  Sound.prototype.init = function () { init.call(this); if (this.master) this.master.gain.value = 0.5 * OPT.volume; };
}

// the loading screen says where it is taking you
function loadingFor(id) {
  const map = MAPS.find(m => m.id === id), tips = ['Shift boosts. Drifting and drafting refill the tank.', 'A crash never ends a run. It only breaks the clean streak.', 'V changes the view, T the time of day, M the radio.', 'Space pulls the handbrake.', 'Options lets you pin any time of day to any route.'];
  const name = document.getElementById('loadMap'), tip = document.getElementById('loadTip');
  if (map && name) name.textContent = map.name;
  if (tip) tip.textContent = tips[Math.floor(Math.random() * tips.length)];
}
loadingFor(MAPS[MAP_IDX].id);
