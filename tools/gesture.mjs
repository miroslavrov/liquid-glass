// usage: CDP_PORT=9333 node tools/gesture.mjs <url> <css-selector> '<steps json>'
// Replays a native-style gesture with real mouse events (same step format as tools/simdrag.swift:
// [x0,y0, "hold",ms, x,y,ms, ...] in css px relative to the element's left/top) and logs, per frame,
// (VIEW=402x874 emulates the iPhone viewport of the demo twins) the deform of every Glass inside the selector: t(ms since press) sx sy x y scale.
const [url, sel, stepsJson] = process.argv.slice(2);
const steps = JSON.parse(stepsJson);
const P = process.env.CDP_PORT || 9333;
const t = await (await fetch(`http://localhost:${P}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Page.bringToFront');
if (process.env.VIEW) { const [w, h] = process.env.VIEW.split('x').map(Number); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 3, mobile: true }); }
await send('Page.navigate', { url });
await new Promise((r) => setTimeout(r, 2500));
const box = await ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); const r = e.getBoundingClientRect(); return [r.left, r.top]; })()`);
await ev(`import('/src/glass.js').then(({ Glass }) => { const root = document.querySelector(${JSON.stringify(sel)}); window.__log = []; const f = () => { for (const g of Glass.all || []) { if (!root.contains(g.el)) continue; const r = g.el.getBoundingClientRect(), d = g.deform; __log.push([performance.now() - (window.__t0 || 0), r.left + r.width / 2, r.width, r.height, d.sx, d.sy, d.x, d.y, d.scale, g.options.opacity ?? 1]); } if (!window.__stop) requestAnimationFrame(f); }; requestAnimationFrame(f); return 1; })`);
const M = (type, x, y) => send('Input.dispatchMouseEvent', { type, x: box[0] + x, y: box[1] + y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
let x = steps[0], y = steps[1];
await M('mouseMoved', x, y);
await ev('window.__t0 = performance.now(); 1');
await M('mousePressed', x, y);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 2; i < steps.length;) {
  if (steps[i] === 'hold') { await sleep(steps[i + 1]); i += 2; continue; }
  const [tx, ty, ms] = steps.slice(i, i + 3); const n = Math.max(1, Math.round(ms / 8.33));
  for (let k = 1; k <= n; k++) { await M('mouseMoved', x + (tx - x) * k / n, y + (ty - y) * k / n); await sleep(8.33); }
  x = tx; y = ty; i += 3;
}
await M('mouseReleased', x, y);
await sleep(1500);
const log = await ev('window.__stop = 1; __log');
for (const r of log) console.log(r.map((v) => (typeof v === 'number' ? +v.toFixed(3) : v)).join(' '));
await fetch(`http://localhost:${P}/json/close/${t.id}`);
process.exit(0);
