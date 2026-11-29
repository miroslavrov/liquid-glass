// usage: CDP_PORT=9333 node tools/gesture-track.mjs <url> <selector>
// Replays the gesture used for reference/shots/button-press.mp4 (press, hold 1.2 s, drag +98 px
// in 8 steps, hold, back, hold, release) and prints the element's on-screen box every frame,
// in the same format as the iOS track, so the curves can be compared frame by frame.
const [url, sel] = process.argv.slice(2);
const P = process.env.CDP_PORT || 9333;
const t = await (await fetch(`http://localhost:${P}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const fire = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }));
const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Page.bringToFront');
await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Page.navigate', { url });
await sleep(2500);
const [x0, y0] = await ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
await ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); window.__tr = []; const t0 = performance.now(); const f = () => { const r = e.getBoundingClientRect(); __tr.push([(performance.now() - t0) / 1000, r.width, r.height, r.left + r.width / 2, r.top + r.height / 2]); if (!window.__stop) requestAnimationFrame(f); }; requestAnimationFrame(f); })()`);
const m = (type, x, y) => fire('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
await sleep(300);
m('mousePressed', x0, y0); await sleep(1200);
for (let i = 1; i <= 8; i++) { m('mouseMoved', x0 + i * 12.25, y0); await sleep(100); }
await sleep(1200);
m('mouseMoved', x0, y0); await sleep(1200);
m('mouseReleased', x0, y0); await sleep(1500);
const tr = await ev('window.__stop = 1, __tr');
const base = tr[0];
console.log('rest w', base[1].toFixed(1), 'h', base[2].toFixed(1));
let last = '';
for (const [ts, w, h, cx, cy] of tr) {
  const line = `w ${(w / base[1]).toFixed(3)} h ${(h / base[2]).toFixed(3)} dx ${(cx - base[3]).toFixed(1)} dy ${(cy - base[4]).toFixed(1)}`;
  if (line !== last) console.log(ts.toFixed(2), line);
  last = line;
}
await fetch(`http://localhost:${P}/json/close/${t.id}`);
process.exit(0);
