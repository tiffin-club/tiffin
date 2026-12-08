/** tiffin-app — PWA shell origin on app.tiffin.club */
const HTML = '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />\n<title>Tiffin App</title>\n<meta name="theme-color" content="#0A0A0A" />\n<meta name="apple-mobile-web-app-capable" content="yes" />\n<meta name="apple-mobile-web-app-title" content="Tiffin" />\n<link rel="manifest" href="/manifest.webmanifest" />\n<style>\n  :root { --ink:#0A0A0A; --paper:#0A0A0A; --fg:#FAFAF8; --muted:#A3A3A3; }\n  * { box-sizing:border-box; } html,body { height:100%; margin:0; }\n  body { font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif; background:var(--paper); color:var(--fg); display:grid; place-items:center; padding:24px; }\n  main { max-width:28rem; text-align:center; }\n  .eyebrow { font-size:11px; letter-spacing:.16em; text-transform:uppercase; color:var(--muted); margin-bottom:16px; }\n  h1 { font-size:clamp(28px,6vw,40px); font-weight:560; letter-spacing:-.03em; margin:0 0 12px; }\n  p { color:var(--muted); line-height:1.5; margin:0 0 28px; }\n  .meta { font-size:12px; color:var(--muted); display:grid; gap:6px; }\n  a { color:inherit; }\n</style>\n</head>\n<body>\n  <main>\n    <div class="eyebrow">app.tiffin.club</div>\n    <h1>App shell</h1>\n    <p>PWA origin reserved for login, service worker, and play. Product runtime is not cut over yet — live app remains on campsite.ing until staging twin is proven.</p>\n    <div class="meta">\n      <div>Brand home → <a href="https://tiffin.club">tiffin.club</a></div>\n      <div>Staging → <a href="https://staging.tiffin.club">staging.tiffin.club</a></div>\n      <div>Surface: tiffin-app · no shared D1 with campsite</div>\n    </div>\n  </main>\n</body>\n</html>';
const MANIFEST = '{\n  "name": "Tiffin",\n  "short_name": "Tiffin",\n  "description": "The concierge curator",\n  "start_url": "/",\n  "display": "standalone",\n  "background_color": "#0A0A0A",\n  "theme_color": "#0A0A0A",\n  "lang": "en"\n}';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/manifest.webmanifest" || url.pathname === "/manifest.json") {
      return new Response(MANIFEST, {
        headers: {
          "content-type": "application/manifest+json; charset=utf-8",
          "cache-control": "public, max-age=300",
          "x-tiffin-surface": "app-shell",
        },
      });
    }
    if (url.pathname !== "/" && url.pathname !== "/index.html") {
      return Response.redirect(url.origin + "/", 302);
    }
    return new Response(HTML, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "public, max-age=120",
        "x-tiffin-surface": "app-shell",
      },
    });
  },
};
