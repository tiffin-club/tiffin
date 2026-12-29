/*
 * No test asks GitHub anything: which open source is there (src/page/listed.ts) is answered here, and every repository is, unless a test says otherwise.
 * Any other address is fetched as the test has it.
 */
const out = globalThis.fetch;
globalThis.fetch = ((u: RequestInfo | URL, init?: RequestInit) => /^https:\/\/github\.com\/[^/]+\/[^/]+\.git\/info\/refs\?/.test(String(u))
  ? Promise.resolve(new Response('', { headers: { 'content-type': 'application/x-git-upload-pack-advertisement' } }))
  : out(u, init)) as typeof fetch;
