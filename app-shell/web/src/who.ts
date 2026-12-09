/** The steps of the talk open to someone not signed in: the start (where Google is), watching, the test and joining. */
const BEFORE = new Set(['hello', 'watch', 'test', 'born', 'young', 'agree']);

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

/** The first steps are a word each: what the wheel or the topics already say (owner 12-09: no talk where the screen says it). */
export const WORDS = { born: 'Date of birth', about: 'Interests' } as const;
