// usage: CDP_PORT=9333 node tools/drag-bench.mjs <url> <css-selector> [dx] [dy]
// Presses on the element, drags it back and forth with real mouse events and reports frame times.
const [url, sel, DX = '160', DY = '0'] = process.argv.slice(2);
const P = process.env.CDP_PORT || 9333;
const t = await (await fetch(`http://localhost:${P}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
await new Promise((r) => (ws.onopen = r));
const fire = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }));
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Page.bringToFront');
await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Page.navigate', { url });
await new Promise((r) => setTimeout(r, 2500));
const box = await ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, scrollX, scrollY]; })()`);
await ev(`window.__ft = []; (() => { let l = performance.now(); const f = (t) => { __ft.push(t - l); l = t; if (!window.__stop) requestAnimationFrame(f); }; requestAnimationFrame(f); })(); 1`);
const [x0, y0] = box; console.error('box', box);
if (process.env.PROFILE) { await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 500 }); await send('Profiler.start'); }
fire('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1 });
const t0 = Date.now();
for (let i = 0; i < 120; i++) {
  const k = Math.sin((i / 120) * Math.PI * 4);
  fire('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + k * +DX, y: y0 + k * +DY, button: 'left', buttons: 1 });
  await new Promise((r) => setTimeout(r, 16));
  if (process.env.SHOT && i === +(process.env.SHOT_AT || 20)) { const s = await send('Page.captureScreenshot', { format: 'png' }); (await import('node:fs')).writeFileSync(process.env.SHOT, Buffer.from(s.result.data, 'base64')); }
}
fire('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x0, y: y0, button: 'left', clickCount: 1 });
await new Promise((r) => setTimeout(r, 2500));
const idle = await ev(`import('/src/render/gl.js').then(({ GLRenderer: G }) => new Promise((r) => { const f0 = G.flushes; setTimeout(() => r({ idleFlushes: G.flushes - f0 }), 1000); }))`);
const res = await ev(`(() => { window.__stop = 1; const d = __ft.slice(2).sort((a, b) => a - b); const n = d.length; return { frames: n, avg: +(d.reduce((a, b) => a + b, 0) / n).toFixed(1), p95: +d[Math.floor(n * .95)].toFixed(1), max: +d[n - 1].toFixed(1), canvases: document.querySelectorAll('.lg-canvas').length }; })()`);
if (process.env.PROFILE) {
  const { result } = await send('Profiler.stop');
  const p = result.profile; const self = new Map(); const byId = new Map(p.nodes.map((n) => [n.id, n]));
  const dt = p.timeDeltas; const counts = new Map();
  p.samples.forEach((s, i) => counts.set(s, (counts.get(s) || 0) + (dt[i] || 0)));
  for (const [id, t] of counts) { const n = byId.get(id); const k = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + t); }
  console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, t]) => `${(t / 1000).toFixed(0)}ms ${k}`).join('\n'));
}
const dom = await ev(`import('/src/render/domlayer.js').then((m) => m.DomLayer.stats || null)`);
console.log(sel, JSON.stringify(res), JSON.stringify(idle), dom ? `dom ${JSON.stringify(dom)}` : '', 'wall', Date.now() - t0, 'ms');
await fetch(`http://localhost:${P}/json/close/${t.id}`);
process.exit(0);
