// A stand-in for an AI app that shows a tiffin view in a message, as MCP Apps describes it: the view in a frame on a site of its
// own, under the policy its csp asks for and no more, with no <base> and nothing fetched from blob: or data:. It answers what the
// view asks as `gives` says, and keeps what it was asked in window.said.
import { build } from 'esbuild';

export const HOST = 'https://chat.test', BOX = 'https://view.test';
/** A module of the worker, bundled and read here. */
export const read = async (path) => {
  const { outputFiles } = await build({ entryPoints: [new URL('../../src/' + path, import.meta.url).pathname], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
};
const policy = ({ connectDomains: c = [], resourceDomains: r = [] }) => { const l = r.join(' '); return `default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data: ${l}; style-src 'self' 'unsafe-inline' blob: data: ${l}; img-src 'self' data: blob: ${l}; font-src 'self' data: blob: ${l}; media-src 'self' data: blob: ${l}; connect-src 'self' ${c.join(' ')}; worker-src 'self' blob: ${l}; frame-src 'none'; object-src 'none'; base-uri 'self'`; };

const APP = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#f6f5f2;font:15px/1.5 system-ui}body[data-dark]{background:#1b1b1a;color:#eee}
#chat{padding:16px;max-width:720px;box-sizing:border-box}#v{display:block;border:0;width:100%;height:240px}
body[data-side] #chat{width:46%}body[data-side] #v{position:fixed;inset:0 0 0 auto;width:54%;height:100%}body[data-side][data-phone] #v{width:100%}</style></head>
<body><div id="chat"><p id="before"></p><iframe id="v" allow="autoplay; fullscreen" sandbox="allow-scripts allow-same-origin allow-popups"></iframe><p id="after"></p></div></body></html>`;
function run(g) {
  const v = document.getElementById('v'), said = window.said = [];
  let mode = 'inline';
  const send = (m) => v.contentWindow.postMessage({ jsonrpc: '2.0', ...m }, '*');
  const context = () => ({ theme: g.theme || 'light', displayMode: mode, availableDisplayModes: g.modes, containerDimensions: mode === 'inline' ? { maxWidth: v.clientWidth, maxHeight: g.maxHeight } : { width: v.clientWidth, height: v.clientHeight } });
  window.stand = (to) => { mode = to; v.style.height = ''; document.body.toggleAttribute('data-side', to === 'fullscreen'); send({ method: 'ui/notifications/host-context-changed', params: context() }); };
  // What the agent asks of the view itself, as an app that offers a view's own tools passes it on.
  const asked = {}; let n = 0;
  window.ask = (method, params) => new Promise((done) => { asked['a' + ++n] = done; send({ id: 'a' + n, method, params }); });
  window.give = (result) => send({ method: 'ui/notifications/tool-result', params: result });
  if (g.theme === 'dark') document.body.setAttribute('data-dark', '');
  if (innerWidth < 700) document.body.setAttribute('data-phone', '');
  document.getElementById('before').textContent = g.before || ''; document.getElementById('after').textContent = g.after || '';
  addEventListener('message', (e) => {
    const m = e.data;
    if (e.source !== v.contentWindow || !m || m.jsonrpc !== '2.0') return;
    if (asked[m.id] && !m.method) { asked[m.id](m.result ?? { error: m.error }); return; }
    said.push(m);
    const ok = (result) => send({ id: m.id, result });
    if (m.method === 'ui/initialize') ok({ protocolVersion: '2026-01-26', hostInfo: { name: 'chat' }, hostCapabilities: g.capabilities || {}, hostContext: context() });
    else if (m.method === 'ui/notifications/initialized') window.give(g.result);
    else if (m.method === 'ui/notifications/size-changed') { if (mode === 'inline') v.style.height = m.params.height + 'px'; }
    else if (m.method === 'ui/request-display-mode' && g.muteMode) { /* an app that says it has room and never answers */ }
    else if (m.method === 'ui/request-display-mode') { if (g.modes.includes(m.params.mode) && !g.refuseMode) window.stand(m.params.mode); ok({ mode }); }
    else if ((m.method === 'ui/open-link' && g.refuseLink) || (m.method === 'ui/message' && g.refuseSay)) ok({ isError: true });
    else if (m.method === 'ui/update-model-context' && g.refuseContext) send({ id: m.id, error: { code: -32601, message: 'Method not found' } });
    else if (m.method === 'tools/call' && window.tool) window.tool(m.params).then(ok, (x) => send({ id: m.id, error: { code: -32000, message: String(x) } }));
    else if (m.id !== undefined && m.method) ok({});
  });
}
/** Opens `view` ({text, _meta}) in the stand-in; `gives` is what the app gives it. The page, and the frame the view stands in. */
export async function chat(ctx, view, gives) {
  const page = await ctx.newPage();
  await page.route(HOST + '/', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: APP }));
  await page.route(BOX + '/**', (r) => (new URL(r.request().url()).pathname === '/v/view' ? r.fulfill({ headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': policy(view._meta.ui.csp) }, body: view.text }) : r.fulfill({ status: 404, body: '' })));
  await page.goto(HOST + '/');
  await page.evaluate(run, { modes: ['inline', 'fullscreen'], maxHeight: 800, ...gives });
  await page.evaluate((src) => { document.getElementById('v').src = src; }, BOX + '/v/view');
  await page.frameLocator('#v').locator('#row li, iframe, [data-kept] #go').first().waitFor({ state: 'attached' });
  return { page, view: page.frameLocator('#v'), ask: (method, params) => page.evaluate(([m, p]) => window.ask(m, p), [method, params]), said: (method) => page.evaluate((k) => window.said.filter((m) => m.method === k).map((m) => m.params), method) };
}
