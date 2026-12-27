import type { Me } from '../api.js';

/*
 * When the sign-in is the first screen: on a device that has not opened tiffin before, for someone who came by no link and for
 * no errand, once the server has said that nobody is signed in. The Lounge is under it all the while, and one press goes there;
 * from then on the app opens on the Lounge, signed in or not. DOM-free.
 */
export interface Came {
  /** This device has opened tiffin before: the Lounge as it last came is kept here (opened.ts), or it has been said hello to. */
  kept: boolean;
  /** A link names a work, or the place in the Lounge a reload goes back to. */
  link: boolean;
  /** Sent to the line that connects an agent, or by a Hermes's QR. */
  errand: boolean;
  /** Back from somewhere: Google, OpenAI, another app's file. What came of it is told first. */
  back: boolean;
}

/** How long the mark waits for the answer and for the sign-in to be drawn (ms); the Lounge comes then, and nothing takes its place. */
export const GREET_MS = 4000;

/** Whether it may be, before the server is asked: the mark waits for the answer only then. */
export const mayGreet = (c: Came): boolean => !c.kept && !c.link && !c.errand && !c.back;

/**
 * Whether nobody is here: neither signed in, nor known to Google with an account still to agree to or an ask still to be answered,
 * nor told to come back at a later age; and there is a way in.
 */
export const nobodyIn = (me: Pick<Me, 'person' | 'joining' | 'asking' | 'age' | 'google' | 'test'>): boolean => !me.person && !me.joining && !me.asking && me.age !== 'no' && Boolean(me.google || me.test);
