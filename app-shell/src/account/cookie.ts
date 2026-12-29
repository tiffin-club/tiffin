/* A cookie read and written, and a token as it is kept: what stands on nothing else here. */
export const cookieOf = (req: Request, name: string): string | null => (req.headers.get('cookie') ?? '').match(new RegExp('(?:^|;\\s*)' + name + '=([A-Za-z0-9_-]{16,80})'))?.[1] ?? null;
export const bake = (name: string, value: string, seconds: number): string => `${name}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`;
/** A session as it is kept: its token's SHA-256. */
export const sessionHash = async (token: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))), (b) => b.toString(16).padStart(2, '0')).join('');
