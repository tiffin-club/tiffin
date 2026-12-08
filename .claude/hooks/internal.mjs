/** Minimal secret detectors for Tiffin sessions (keep development unblocked). */
export function secretIn(text) {
  if (typeof text !== 'string' || !text) return [];
  const hits = [];
  const patterns = [
    [/\bsk-[a-zA-Z0-9]{20,}\b/g, 'openai-like key'],
    [/\bsk-ant-[a-zA-Z0-9\-_]{20,}\b/g, 'anthropic key'],
    [/\bghp_[a-zA-Z0-9]{20,}\b/g, 'github pat'],
    [/\bgho_[a-zA-Z0-9]{20,}\b/g, 'github oauth token'],
    [/\bAKIA[0-9A-Z]{16}\b/g, 'aws access key id'],
    [/\bAIza[0-9A-Za-z\-_]{30,}\b/g, 'google api key'],
    [/-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/g, 'private key block'],
    [/\bcloudflare[^\n]{0,40}api[^\n]{0,20}[a-zA-Z0-9_\-]{30,}/gi, 'cloudflare token-shaped'],
  ];
  for (const [re, name] of patterns) {
    if (re.test(text)) hits.push(name);
    re.lastIndex = 0;
  }
  return hits;
}
