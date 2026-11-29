// usage: CDP_PORT=9333 node tools/press-shots.mjs <url> <selector> <outPrefix> [moveX=0] [w=402] [h=874] [dpr=3]
// Presses the centre of <selector>, optionally drags by moveX px over 0.5 s, and screenshots the
// viewport every 50 ms (20 fps, same as the frame strips cut from simulator videos) until 0.8 s after release.
const [url, sel, out, moveX = '0', W = '402', H = '874', D = '3'] = process.argv.slice(2);
const P = process.env.CDP_PORT || 9333;
const fs = await import('fs');
const t = await (await fetch(`http://localhost:${P}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Page.bringToFront');
await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: +D, mobile: false });
await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Page.navigate', { url });
await sleep(2500);
const [x0, y0] = await ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
const m = (type, x) => send('Input.dispatchMouseEvent', { type, x, y: y0, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
let n = 0;
const times = [];
// CLIP="y h" captures only that css band (much faster at dpr 3, so the 50 ms cadence holds)
const clip = process.env.CLIP ? (([y, h]) => ({ x: 0, y, width: +W, height: h, scale: 1 }))(process.env.CLIP.split(' ').map(Number)) : undefined;
const shot = async () => { const at = Date.now() - t0; const s = await send('Page.captureScreenshot', { format: 'png', clip }); times.push(at); fs.writeFileSync(`${out}${String(n++).padStart(3, '0')}.png`, Buffer.from(s.result.data, 'base64')); };
const t0 = Date.now();
const until = async (ms) => { while (Date.now() - t0 < ms) { const a = Date.now(); await shot(); await sleep(Math.max(0, 50 - (Date.now() - a))); } };
await shot();
// HOLD=ms releases after that long (default 1500; e.g. HOLD=100 for a short tap, no drag)
const HOLD = +(process.env.HOLD || 1500);
await m('mousePressed', x0);
// STEPS="hold:690;move:240:380;hold:1620" replays a multi-segment drag (move:dx css px:ms, relative to the press point); release afterwards
if (process.env.STEPS) {
  let x = x0, at = 0;
  for (const st of process.env.STEPS.split(';')) {
    const [k, a1, a2] = st.split(':');
    if (k === 'hold') { at += +a1; await until(at); continue; }
    // position follows wall time (screenshots must not slow the finger down)
    const tx = x0 + +a1, ms = +a2, sx = x, s0 = Date.now() - t0;
    for (let el = 0; el < ms; el = Date.now() - t0 - s0) {
      x = sx + (tx - sx) * el / ms; await m('mouseMoved', x);
      if (Date.now() - t0 - times[times.length - 1] >= 45) await shot(); else await sleep(8);
    }
    x = tx; await m('mouseMoved', x);
    at += ms;
  }
  await m('mouseReleased', x); await until(at + 800);
  console.log('frames', n);
  fs.writeFileSync(`${out}times.json`, JSON.stringify(times));
  await fetch(`http://localhost:${P}/json/close/${t.id}`);
  process.exit(0);
}
await until(Math.min(600, HOLD));
const steps = +moveX ? 10 : 0;
for (let i = 1; i <= steps; i++) { await m('mouseMoved', x0 + (+moveX * i) / steps); await until(600 + i * 50); }
await until(HOLD);
{ const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${out}hold.png`, Buffer.from(s.result.data, 'base64')); }
if (process.env.EVAL) console.log(await ev(process.env.EVAL));
await m('mouseReleased', x0 + +moveX); await until(HOLD + 800);
console.log('frames', n);
fs.writeFileSync(`${out}times.json`, JSON.stringify(times));
await fetch(`http://localhost:${P}/json/close/${t.id}`);
process.exit(0);
