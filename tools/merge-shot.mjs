const [url, out, gap] = process.argv.slice(2);
const tabs = await (await fetch('http://127.0.0.1:9333/json/new?' + encodeURIComponent(url), { method: 'PUT' })).json();
const ws = new WebSocket(tabs.webSocketDebuggerUrl); let id = 0; const P = {};
const send = (m, p = {}) => new Promise((r) => { P[++id] = r; ws.send(JSON.stringify({ id, method: m, params: p })); });
const errs = [];
ws.onmessage = (e) => { const d = JSON.parse(e.data); if (d.id && P[d.id]) P[d.id](d.result); if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
await new Promise((r) => (ws.onopen = r));
await send('Runtime.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true }); await send('Page.bringToFront'); await send('Page.reload', { ignoreCache: true });
await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 900, deviceScaleFactor: 2, mobile: false });
await new Promise((r) => setTimeout(r, 2500));
const ev = async (x) => (await send('Runtime.evaluate', { expression: x, returnByValue: true })).result?.value;
for (const g of gap.split(',')) {
  await ev(`window.__noAnim=1;document.getElementById('mergeAnim').scrollIntoView({block:'center'});document.getElementById('mergeAnim').style.gap='${g}px';window.__groups&&__groups.a.invalidate();1`);
  await new Promise((r) => setTimeout(r, 600));
  const b = await ev(`JSON.stringify(document.getElementById('mergeAnim').parentElement.getBoundingClientRect())`);
  const r = JSON.parse(b);
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, clip: { x: r.x + (await ev('scrollX')), y: r.y + (await ev('scrollY')), width: Math.min(r.width, 700), height: r.height, scale: 1 } });
  (await import('fs')).writeFileSync(`${out}-${g}.png`, Buffer.from(shot.data, 'base64'));
}
console.log(errs.join('\n').slice(0, 1500));
await send('Target.closeTarget', { targetId: tabs.id }); process.exit(0);
