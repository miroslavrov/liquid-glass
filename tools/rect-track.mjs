// usage: node tools/rect-track.mjs <url> <element-expr> "at dx dy  dx dy ms|hold ms|up ms|down dx dy ..."
// Like jelly-track, but samples an element's border box per frame: t cx cy w h (t from pointerdown).
const [url, elx, gesture] = process.argv.slice(2);
const tabs = await (await fetch('http://127.0.0.1:9333/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tabs.webSocketDebuggerUrl); let id = 0; const P = {};
const send = (m, p = {}) => new Promise((r) => { P[++id] = r; ws.send(JSON.stringify({ id, method: m, params: p })); });
const fire = (m, p = {}) => ws.send(JSON.stringify({ id: ++id, method: m, params: p }));
ws.onmessage = (e) => { const d = JSON.parse(e.data); if (d.id && P[d.id]) P[d.id](d.result); };
await new Promise((r) => (ws.onopen = r));
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Page.bringToFront'); await send('Network.enable'); await send('Network.clearBrowserCache'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: 402, height: 874, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url }); await sleep(2500);
const [x0, y0] = await ev(`(() => { const e = window.__e = ${elx}; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
await ev(`(() => { window.__tr = []; addEventListener('pointerdown', (e) => { window.__tp ??= performance.now(); }, true); addEventListener('pointerup', () => { window.__tu = (performance.now() - __tp) / 1000; }, true);
  const f = () => { const r = __e.getBoundingClientRect(); if (window.__tp != null) __tr.push([(performance.now() - __tp) / 1000, r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]); requestAnimationFrame(f); }; f(); })()`);
const m = (type, x, y) => fire('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
const g = gesture.split(/\s+/).filter(Boolean);
const at = g[0] === 'at' ? g.splice(0, 3).slice(1).map(Number) : [0, 0];
await sleep(300);
let x = x0 + at[0], y = y0 + at[1]; m('mouseMoved', x, y); m('mousePressed', x, y);
for (let i = 0; i < g.length;) {
  if (g[i] === 'hold') { await sleep(+g[i + 1]); i += 2; continue; }
  if (g[i] === 'up') { m('mouseReleased', x, y); await sleep(+g[i + 1]); i += 2; continue; }
  if (g[i] === 'down') { x = x0 + +g[i + 1]; y = y0 + +g[i + 2]; m('mouseMoved', x, y); m('mousePressed', x, y); i += 3; continue; }
  const tx = x0 + +g[i], ty = y0 + +g[i + 1], ms = +g[i + 2], n = Math.max(1, Math.round(ms / 8.33));
  const sx = x, sy = y, t0 = Date.now();
  for (let k = 1; k <= n; k++) { while (Date.now() - t0 < k * 8.333) await sleep(1); m('mouseMoved', sx + (tx - sx) * k / n, sy + (ty - sy) * k / n); }
  x = tx; y = ty; i += 3;
}
m('mouseReleased', x, y); await sleep(1200);
console.error('release', await ev('__tu')); for (const r of await ev('__tr')) console.log(r.map((v) => v.toFixed(3)).join(' '));
ws.close(); process.exit(0);
