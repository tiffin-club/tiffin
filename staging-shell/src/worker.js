/** tiffin-staging */
const HTML = '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1" />\n<title>Tiffin Staging</title>\n<meta name="robots" content="noindex,nofollow" />\n<meta name="theme-color" content="#111111" />\n<style>\n  :root { --ink:#111; --bg:#F3F1EC; --muted:#666; --line:#DDD8CE; }\n  * { box-sizing:border-box; } html,body { height:100%; margin:0; }\n  body { font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif; background:var(--bg); color:var(--ink); display:grid; place-items:center; padding:24px; }\n  main { max-width:32rem; }\n  .tag { display:inline-block; border:1px solid var(--line); border-radius:999px; padding:6px 10px; font-size:11px; letter-spacing:.14em; text-transform:uppercase; color:var(--muted); margin-bottom:16px; }\n  h1 { font-size:clamp(26px,5vw,36px); margin:0 0 12px; letter-spacing:-.02em; }\n  p { color:var(--muted); line-height:1.55; margin:0 0 18px; }\n  ul { margin:0; padding-left:1.1rem; color:var(--muted); line-height:1.6; }\n  a { color:inherit; }\n</style>\n</head>\n<body>\n  <main>\n    <div class="tag">staging.tiffin.club</div>\n    <h1>Staging slot</h1>\n    <p>Tiffin staging twin. Dedicated data plane later — not Campsite production bindings. Public product identity is Tiffin only.</p>\n    <ul>\n      <li>PWA origin: <a href="https://app.tiffin.club">app.tiffin.club</a></li>\n      <li>Brand home: <a href="https://tiffin.club">tiffin.club</a></li>\n    </ul>\n  </main>\n</body>\n</html>';
const SEC = {
        "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin",
        "x-frame-options": "DENY",
        "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
        "content-security-policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; font-src 'none'; script-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
        "cache-control": "no-store",
        "x-tiffin-surface": "staging-slot",
        "x-robots-tag": "noindex"
};
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== "/" && url.pathname !== "/index.html") {
      return Response.redirect(url.origin + "/", 302);
    }
    return new Response(HTML, { headers: { "content-type": "text/html; charset=utf-8", ...SEC } });
  },
};
