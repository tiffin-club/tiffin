/*
 * Keeping what a person hands us (a ChatGPT plan's tokens), ported from Campsite (worker/vault.ts):
 *   AES-256-GCM, the key derived per person with HKDF-SHA256 from the Worker secret VAULT_SECRET, the ciphertext bound to
 *   "person\npurpose", so a record copied to someone else, or opened as something else, does not decrypt. Each record
 *   names the secret it was sealed with; VAULT_SECRET_PREVIOUS still opens older ones. Without the secret nothing is kept.
 */
export interface VaultEnv { VAULT_SECRET?: string; VAULT_SECRET_PREVIOUS?: string }
export interface Sealed { readonly kid: string; readonly iv: string; readonly ct: string }

const SALT = new TextEncoder().encode('tiffin-vault-v1');
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (b: ArrayBuffer | Uint8Array): string => btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function kidOf(secret: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('kid:' + secret)));
  return [...d.slice(0, 4)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
function bytes(secret: string): Uint8Array<ArrayBuffer> | null {
  try { const raw = unb64(secret.trim()); return raw.length >= 32 ? raw : null; } catch { return null; }
}
async function aesFor(secret: string, person: string): Promise<CryptoKey> {
  const ikm = await crypto.subtle.importKey('raw', bytes(secret)!, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: SALT, info: enc.encode('person:' + person) }, ikm, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const aad = (person: string, purpose: string): Uint8Array => enc.encode(`${person}\n${purpose}`);

export const vaultOn = (env: VaultEnv): boolean => Boolean(env.VAULT_SECRET && bytes(env.VAULT_SECRET));

export async function seal(env: VaultEnv, person: string, purpose: string, plain: string): Promise<Sealed> {
  if (!vaultOn(env)) throw new Error('VAULT_OFF');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(person, purpose) }, await aesFor(env.VAULT_SECRET!, person), enc.encode(plain));
  return { kid: await kidOf(env.VAULT_SECRET!), iv: b64(iv), ct: b64(ct) };
}

/** The plain text, or null when no configured secret opens it (rotated away, tampered, another person or purpose). */
export async function open(env: VaultEnv, person: string, purpose: string, s: Sealed): Promise<string | null> {
  for (const secret of [env.VAULT_SECRET, env.VAULT_SECRET_PREVIOUS]) {
    if (!secret || !bytes(secret) || (await kidOf(secret)) !== s.kid) continue;
    try { return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(s.iv), additionalData: aad(person, purpose) }, await aesFor(secret, person), unb64(s.ct))); } catch { return null; }
  }
  return null;
}
