/** tiffin-app — public PWA origin */
const HTML = '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />\n<title>Tiffin App</title>\n<meta name="theme-color" content="#0A0A0A" />\n<meta name="apple-mobile-web-app-capable" content="yes" />\n<meta name="apple-mobile-web-app-title" content="Tiffin" />\n<link rel="manifest" href="/manifest.webmanifest" />\n<style>\n  :root { --ink:#0A0A0A; --paper:#0A0A0A; --fg:#FAFAF8; --muted:#A3A3A3; }\n  * { box-sizing:border-box; } html,body { height:100%; margin:0; }\n  body { font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif; background:var(--paper); color:var(--fg); display:grid; place-items:center; padding:24px; }\n  main { max-width:28rem; text-align:center; }\n  .eyebrow { font-size:11px; letter-spacing:.16em; text-transform:uppercase; color:var(--muted); margin-bottom:16px; }\n  h1 { font-size:clamp(28px,6vw,40px); font-weight:560; letter-spacing:-.03em; margin:0 0 12px; }\n  p { color:var(--muted); line-height:1.5; margin:0 0 28px; }\n  .meta { font-size:12px; color:var(--muted); display:grid; gap:6px; }\n  a { color:inherit; }\n</style>\n</head>\n<body>\n  <main>\n    <div class="eyebrow">app.tiffin.club</div>\n    <h1>App shell</h1>\n    <p>PWA origin for login, service worker, and play. Independent public Tiffin surface — not Campsite.</p>\n    <div class="meta">\n      <div>Brand home → <a href="https://tiffin.club">tiffin.club</a></div>\n      <div>Staging → <a href="https://staging.tiffin.club">staging.tiffin.club</a></div>\n    </div>\n  </main>\n</body>\n</html>';
const MANIFEST = '{"name":"Tiffin","short_name":"Tiffin","description":"The living magazine","start_url":"/","display":"standalone","background_color":"#0A0A0A","theme_color":"#0A0A0A","lang":"en"}';
const SEC = {
        "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin",
        "x-frame-options": "DENY",
        "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
        "content-security-policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; manifest-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none",
        "cache-control": "public, max-age=120",
        "x-tiffin-surface": "app-shell"
};
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/manifest.webmanifest" || url.pathname === "/manifest.json") {
      return new Response(MANIFEST, { headers: { "content-type": "application/manifest+json; charset=utf-8", ...SEC } });
    }
    if (url.pathname !== "/" && url.pathname !== "/index.html") {
      return Response.redirect(url.origin + "/", 302);
    }
    return new Response(HTML, { headers: { "content-type": "text/html; charset=utf-8", ...SEC } });
  },
};
