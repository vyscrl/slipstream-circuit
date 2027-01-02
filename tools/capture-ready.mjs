// Real-time capture over a CDP pipe. Run through capture-frame.sh, which holds the capture lock.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [renderer, url, profile, output] = process.argv.slice(2);
const benchmark = process.env.CAPTURE_BENCH === '1';
const chrome = spawn(renderer, [
  ...(benchmark ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []),
  '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--enable-gpu', '--use-angle=metal',
  '--ignore-gpu-blocklist', '--mute-audio', `--window-size=${process.env.CAPTURE_SIZE || (process.env.CAPTURE_RETINA ? '1470,820' : '1280,720')}`,
  ...(process.env.CAPTURE_SCALE || process.env.CAPTURE_RETINA ? [`--force-device-scale-factor=${process.env.CAPTURE_SCALE || 2}`] : []), 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

const pending = new Map(), errors = [];
let nextId = 0, buffer = '', sessionId;

function fail(reason) {
  for (const p of pending.values()) p.reject(new Error(reason));
  pending.clear();
}
chrome.on('error', e => fail(e.message));
chrome.on('exit', () => fail('renderer exited'));
chrome.stdio[3].on('error', e => fail(e.message));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { chrome.kill('SIGKILL'); process.exit(1); });

chrome.stdio[4].setEncoding('utf8').on('data', chunk => {
  const parts = (buffer + chunk).split('\0');
  buffer = parts.pop();
  for (const part of parts) {
    const msg = JSON.parse(part);
    if (msg.id) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p?.reject(new Error(msg.error.message));
      else p?.resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      errors.push(d.exception?.description || d.text);
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map(a => a.value ?? a.description).join(' '));
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      errors.push(`${msg.params.entry.text} ${msg.params.entry.url || ''}`.trim());
    }
  }
});

function send(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} timed out`)); }, process.env.CAPTURE_PROBE ? 240000 : 45000);
    pending.set(id, {
      resolve: v => { clearTimeout(timer); resolve(v); },
      reject: e => { clearTimeout(timer); reject(e); },
    });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}

// Runs in the page. state, camMode and pr are top-level bindings of the game's main.js.
const measure = `new Promise(resolve => {
  const began = performance.now();
  const fixed = ${benchmark};
  if (fixed) {
    pr = 1;
    resize();
  }
  const status = () => {
    const car = window.__g?.cur();
    if (!car) return { ready: false };
    const spec = car.spec;
    const needsDonor = state === 'drive' && camMode === 0 && !!spec.model && spec.id !== 'concept';
    const modelReady = !spec.model || !!car.ready;
    return { ready: modelReady && (!needsDonor || !!car.donor), car: spec.name, state, view: camMode,
      modelReady, donorRequired: needsDonor, donorLoaded: !!car.donor };
  };
  let warm = 60, last, readyMs, startRatio;
  const times = [];
  const tick = now => {
    // Compare the same pixel count, independently of each build's adaptive scaler.
    if (fixed) adaptT = adaptSum = 0;
    const s = status();
    if (readyMs === undefined) {
      if (s.ready) readyMs = Math.round(performance.now() - began);
      else if (performance.now() - began > 30000) return resolve({ ...s, readyTimeout: true });
    } else if (warm > 0) {
      if (--warm === 0) startRatio = pr;
    } else if (last !== undefined) times.push(now - last);
    if (readyMs !== undefined && warm === 0) last = now;
    if (times.length < 120) return requestAnimationFrame(tick);
    const sorted = [...times].sort((a, b) => a - b), mean = times.reduce((a, b) => a + b) / times.length;
    const round = v => Math.round(v * 100) / 100;
    resolve({ ...s, bootMs: window.__bootMs, fixed, readyMs, frames: times.length, medianMs: round((sorted[59] + sorted[60]) / 2),
      p95Ms: round(sorted[113]), avgFps: round(1000 / mean),
      pixelRatioStart: round(startRatio), pixelRatioEnd: round(__g.renderer.getPixelRatio()) });
  };
  requestAnimationFrame(tick);
})`;

try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
  for (const domain of ['Runtime', 'Log', 'Page']) await send(`${domain}.enable`);
  const nav = await send('Page.navigate', { url });
  if (nav.errorText) throw new Error(nav.errorText);
  // The navigation must land before evaluating, or the promise is lost with about:blank.
  for (let i = 0; !(await evaluate(`location.href !== 'about:blank' && document.readyState === 'complete'`)); i++) {
    if (i > 300) throw new Error('page load timed out');
    await new Promise(r => setTimeout(r, 100));
  }
  if (errors.length && !(await evaluate('Boolean(window.__g)'))) {
    throw new Error('The game failed during startup.');
  }
  const script = process.env.CAPTURE_PROBE || (process.env.CAPTURE_GARAGE === '1' && new URL('./check-garage.js', import.meta.url));
  const probe = script ? readFileSync(script, 'utf8') : measure;
  const report = await evaluate(probe);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(output, Buffer.from(shot.data, 'base64'));
  console.log(JSON.stringify({ ...report, scriptErrors: errors }, null, 2));
  if (!report.ready || errors.length) process.exitCode = 2;
} catch (e) {
  console.error(e.message);
  if (errors.length) console.error(errors.join('\n'));
  process.exitCode = 1;
} finally {
  chrome.kill('SIGKILL');
}
