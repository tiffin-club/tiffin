/** tiffin-staging — PWA origin + OAuth route stubs */
const HTML = '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Tiffin App</title>\n<meta name="theme-color" content="#0A0A0A"/>\n<link rel="manifest" href="/manifest.webmanifest"/>\n<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0A0A0A;color:#FAFAF8;font-family:ui-sans-serif,system-ui,sans-serif;padding:24px;text-align:center}a{color:inherit}.m{color:#A3A3A3;font-size:14px;line-height:1.5}</style></head>\n<body><main><div class="m">staging.tiffin.club</div><h1 style="font-weight:560;letter-spacing:-.03em">Staging shell</h1>\n<p class="m">Google SSO callback routes are reserved. Product runtime ships here independently of Campsite.</p>\n<p class="m"><a href="https://tiffin.club">tiffin.club</a> · <a href="/auth/google/start">Start Google sign-in (stub)</a></p>\n</main></body></html>';
const MANIFEST = '{"name":"Tiffin","short_name":"Tiffin","start_url":"/","display":"standalone","background_color":"#0A0A0A","theme_color":"#0A0A0A"}';
const SEC = {
        "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin",
        "x-frame-options": "DENY",
        "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
        "content-security-policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; manifest-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
        "x-tiffin-surface": "staging-slot",
        "cache-control": "public, max-age=120",
};
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/manifest.webmanifest" || url.pathname === "/manifest.json") {
      return new Response(MANIFEST, { headers: { "content-type": "application/manifest+json; charset=utf-8", ...SEC } });
    }
    if (url.pathname === "/auth/google/start") {
      return new Response(JSON.stringify({
        ok: false,
        status: "oauth_not_wired",
        message: "Configure GOOGLE_CLIENT_ID/SECRET on tiffin-staging then implement PKCE start",
        expectedCallback: "https://staging.tiffin.club/auth/google/callback",
        stagingCallback: "https://staging.tiffin.club/auth/google/callback",
      }, null, 2), { status: 501, headers: { "content-type": "application/json; charset=utf-8", ...SEC } });
    }
    if (url.pathname === "/auth/google/callback") {
      return new Response(JSON.stringify({
        ok: false,
        status: "oauth_callback_stub",
        message: "OAuth client redirect URI is reserved; app handler not deployed yet",
        query: Object.fromEntries(url.searchParams),
      }, null, 2), { status: 501, headers: { "content-type": "application/json; charset=utf-8", ...SEC } });
    }
    if (url.pathname !== "/" && url.pathname !== "/index.html") {
      return Response.redirect(url.origin + "/", 302);
    }
    return new Response(HTML, { headers: { "content-type": "text/html; charset=utf-8", ...SEC } });
  },
};
