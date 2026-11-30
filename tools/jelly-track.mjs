// usage: [RAW=1: one move per segment, as the logged touches] node tools/jelly-track.mjs <url> <knob-owner-expr> x0off "[at dx dy] dx dy ms|hold ms|up ms|at dx dy|down ..." [release=1]
// Replays a native jcap gesture (device pt == css px) on a glass control and prints the knob lens per frame
// in the format of research tools/jelly.py: t cx cy w h b (w,h = lens size incl. lift, strain and jelly).
const [url, owner, gesture, rel = '1'] = process.argv.slice(2);
const tabs = await (await fetch('http://127.0.0.1:9333/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tabs.webSocketDebuggerUrl); let id = 0; const P = {};
const send = (m, p = {}) => new Promise((r) => { P[++id] = r; ws.send(JSON.stringify({ id, method: m, params: p })); });
const fire = (m, p = {}) => ws.send(JSON.stringify({ id: ++id, method: m, params: p }));
ws.onmessage = (e) => { const d = JSON.parse(e.data); if (d.id && P[d.id]) P[d.id](d.result); };
await new Promise((r) => (ws.onopen = r));
const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Page.bringToFront'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: 402, height: 874, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url }); await sleep(2500);
const [x0, y0, bw, bh] = await ev(`(() => { const k = ${owner}.knob; const r = k.k.getBoundingClientRect(); window.__k = k; return [r.left + r.width / 2, r.top + r.height / 2, k.k.offsetWidth, k.k.offsetHeight]; })()`);
await ev(`(() => { const k = __k, j = k.j; window.__tr = []; const t0 = window.__t0 = performance.now(); addEventListener('pointerdown', (e) => { window.__tp ??= (e.timeStamp - t0) / 1000; }, true); let pts = null; const f = (ts) => { if (!window.__stop) requestAnimationFrame(f); const at = pts; pts = ts; if (at == null) return; { const r = k.k.getBoundingClientRect(); const sx = j.sx.value * j.scale.value * (j.ssx ?? 1) * (j.gx ?? 1), sy = j.sy.value * j.scale.value * (j.ssy ?? 1) * (j.popY ?? 1) * (j._hsOn ? j.hs.value / j.scale.value : 1);
  __tr.push([(at - t0) / 1000, r.left + r.width / 2 + j.x.value + (j.sdx || 0), r.top + r.height / 2 + j.y.value, ${bw} * sx, ${bh} * sy, ${bw} * j.scale.value, ${bh} * j.scale.value * (j._aspect || 1)]); } }; requestAnimationFrame(f); })()`);
const m = (type, x, y) => fire('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
await sleep(500); console.error("hit", await ev(`(() => { const e = document.elementFromPoint(${x0}, ${y0}); return e && (e.id + "." + e.className); })()`));
const g = gesture.split(/\s+/).filter(Boolean);
// "at dx dy" first: press at an offset from the tracked element's centre (replayed native touches)
const at = g[0] === 'at' ? g.splice(0, 3).slice(1).map(Number) : [0, 0];
let x = x0 + at[0], y = y0 + at[1]; m('mouseMoved', x, y); m('mousePressed', x, y);
// the read runs first among the frame's rAF callbacks (registered before any control loop), so it sees the state
// the previous frame drew and is stamped with that frame's time (a setTimeout read batched behind long frames)
// one schedule for the whole gesture: per-segment clocks drift a few ms per segment on long replays
const g0 = Date.now(); let T = 0; const until = async (t) => { while (Date.now() - g0 < t) await sleep(1); };
for (let i = 0; i < g.length;) {
  if (g[i] === 'hold') { T += +g[i + 1]; await until(T); i += 2; continue; }
  if (g[i] === 'up') { m('mouseReleased', x, y); T += +g[i + 1]; await until(T); i += 2; continue; }
  if (g[i] === 'down') { m('mousePressed', x, y); i += 1; continue; }
  if (g[i] === 'at') { x = x0 + +g[i + 1]; y = y0 + +g[i + 2]; fire('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 }); i += 3; continue; }
  const tx = x0 + +g[i], ty = y0 + +g[i + 1], ms = +g[i + 2], n = process.env.RAW ? 1 : Math.max(1, Math.round(ms / 8.33));
  const sx = x, sy = y, T0 = T;
  for (let k = 1; k <= n; k++) { await until(T0 + k * ms / n); m('mouseMoved', sx + (tx - sx) * k / n, sy + (ty - sy) * k / n); }
  T = T0 + ms; x = tx; y = ty; i += 3;
}
if (rel === '1') m('mouseReleased', x, y);
await sleep(1600);
const tr = await ev('window.__stop = 1, __tr'); console.log(`# press ${await ev('window.__tp')}`); console.error('value', await ev(`${owner}.value`), 'left', await ev(`${owner}.knob.k.style.left`), await ev(`(() => { const k = ${owner}.knob, r = k.k.getBoundingClientRect(); return JSON.stringify([r.left, r.width, k.j.x.value, k.j.sdx, k.j.x.target]); })()`));
for (const [t, cx, cy, w, h, b1, b2] of tr) console.log(`${t.toFixed(4)} d=0 cx=${cx.toFixed(2)} cy=${cy.toFixed(2)} w=${w.toFixed(2)} h=${h.toFixed(2)} b=${b1.toFixed(1)}x${b2.toFixed(1)} r=0`);
await send('Target.closeTarget', { targetId: tabs.id }); process.exit(0);
