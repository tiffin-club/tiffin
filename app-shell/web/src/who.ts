/** The steps of the talk open to someone not signed in: the start (where Google is), watching, the test and joining. */
const BEFORE = new Set(['hello', 'watch', 'test', 'born', 'young', 'agree']);

/**
 * The step the curtain opens on: one it has, else its start (P0-1, audit 12-21: Profile's About you began a step the curtain no
 * longer has, which drew an empty panel, and folding kept it, so the agents button opened the same empty panel until a reload).
 */
export const stepOr = (step: string, has: (s: string) => boolean, signedIn: boolean): string => (has(step) ? step : signedIn ? 'home' : 'hello');

/** Where the talk stands for who is there: without a person, a step that needs one goes back to the start. */
export const talkFor = (step: string, signedIn: boolean): string => (signedIn || BEFORE.has(step) ? step : 'hello');

/** The AI a person says they talk to most, asked once the topics are told (the interview that connects it). */
export type Uses = 'chatgpt' | 'claude' | 'hermes';
type Plan = { connected: boolean; status?: 'ok' | 'reconnect' } | null | undefined;

/**
 * Where the interview goes from their answer: ChatGPT to its plan when one can be connected here (else to the apps,
 * where ChatGPT takes tiffin's address), Claude to the apps, Hermes to its four letters.
 */
export const usesNext = (uses: Uses, plan: Plan): 'plan' | 'app' | 'hermes' | 'ready' =>
  uses === 'hermes' ? 'hermes' : uses === 'claude' ? 'app'
    : plan && (!plan.connected || plan.status === 'reconnect') ? 'plan' : plan?.connected ? 'ready' : 'app';

/** Back from OpenAI: someone the plan step sent goes on at ready, whatever OpenAI said (the notice says how it went). */
export const backFromPlan = (chatgpt: string | null, fromPlanStep: boolean): 'ready' | null => (chatgpt && fromPlanStep ? 'ready' : null);

/** What the first two steps say: a word each, the wheel and the topics being the question. */
export const WORDS = { born: 'Date of birth', about: 'Interests' } as const;
