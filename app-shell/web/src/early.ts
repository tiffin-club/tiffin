/*
 * What the first screen is made of is asked for before the app's own code is there (public/look.js): who is here, the Lounge, and the
 * work a link names. Each answer is given once, to the first who asks for the same address; whoever asks after that asks anew.
 */
const before = globalThis as { tiffinAsked?: Record<string, Promise<Response>> };
/** The answer on its way for this address, if it was asked for early. */
export function soon(url: string): Promise<Response> | undefined {
  const r = before.tiffinAsked?.[url];
  if (r) delete before.tiffinAsked![url];
  return r;
}
