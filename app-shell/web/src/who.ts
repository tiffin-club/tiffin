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

/**
 * Google, found by asking (owner 12-09): not a button on home, but the agent asking where the person keeps track of
 * what they check, and the answer is the reason for the one connection that fits it.
 */
export type Keeps = 'calendar' | 'mail';
type Offered = readonly ('calendar' | 'gmail')[];
/** The places the agent can ask about, as this deployment can read them: Gmail only where its scope is on. */
export const keepsAsked = (offered: Offered): Keeps[] => [...(offered.includes('calendar') ? ['calendar' as const] : []), ...(offered.includes('gmail') ? ['mail' as const] : [])];
/** What Google is asked for once that answer is given: only what the answer named. */
export const connectFor = (keeps: Keeps): 'calendar' | 'gmail' => (keeps === 'mail' ? 'gmail' : 'calendar');
/** Asked of someone signed in with nothing kept yet and Google not connected, where it can be. */
export const asksWhere = (kept: number, google: { connected: boolean; offered: Offered } | null): boolean => kept === 0 && !!google && !google.connected && keepsAsked(google.offered).length > 0;
