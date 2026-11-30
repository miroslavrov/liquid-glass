// usage: CDP_PORT=9333 node tools/seek-shots.mjs <url> <setup-js> <frame-js> <times.json> <outDir> [w=402] [h=874] [dpr=3]
// Runs <setup-js> once, then for each time T in times.json evaluates <frame-js> with T bound and screenshots:
// deterministic frames of an animation whose state is a pure function of T (no wall-clock jitter).
const [url, setup, frame, tf, out, W = '402', H = '874', D = '3'] = process.argv.slice(2);
const P = process.env.CDP_PORT || 9333;
const fs = await import('fs');
fs.mkdirSync(out, { recursive: true });
const times = JSON.parse(fs.readFileSync(tf, 'utf8'));
const t = await (await fetch(`http://localhost:${P}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
await new Promise((r) => (ws.onopen = r));
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: +D, mobile: false });
await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Page.navigate', { url });
await sleep(2500);
console.log('setup', JSON.stringify(await ev(setup)));
for (let n = 0; n < times.length; n++) {
  const r = await ev(`(async (T) => { ${frame}; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); })(${times[n]})`);
  if (r?.subtype === 'error') console.log('frame error', r.description);
  await sleep(+(process.env.SETTLE || 120));
  const s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${out}/${String(n).padStart(3, '0')}.png`, Buffer.from(s.result.data, 'base64'));
}
await fetch(`http://localhost:${P}/json/close/${t.id}`);
process.exit(0);
