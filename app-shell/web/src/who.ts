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
 * Google, found by onboarding (owner 12-09: "너무 다짜고짜", "굳이 말 걸듯이 하는 게 아니라"). The first things asked are
 * only a word each (Date of birth, Interests), because a wheel or a set of topics needs no talk. Once those few are done
 * the onboarding begins, with the one light question that matters; only an answer that Google can serve gets the
 * connection, with that answer as its reason.
 */
export type Keeps = 'calendar' | 'mail';
type Offered = readonly ('calendar' | 'gmail')[];
/** The places Google can serve, as this deployment can read them: Gmail only where its scope is on. */
export const keepsAsked = (offered: Offered): Keeps[] => [...(offered.includes('calendar') ? ['calendar' as const] : []), ...(offered.includes('gmail') ? ['mail' as const] : [])];
/** What Google is asked for once that answer is given: only what the answer named. */
export const connectFor = (keeps: Keeps): 'calendar' | 'gmail' => (keeps === 'mail' ? 'gmail' : 'calendar');
/** After the interests: the onboarding only where there is a Google to be found for; else straight on to the AI they use. */
export const afterAbout = (offered: Offered): 'first' | 'model' => (keepsAsked(offered).length ? 'first' : 'model');
/** Back from Google: someone a reason step sent goes on at model, whatever Google said (the notice says how it went). */
export const backFromWorkspace = (workspace: string | null, fromWhy: boolean): 'model' | null => (workspace && fromWhy ? 'model' : null);
/** The first steps are a word each: what the wheel or the topics already say. */
export const WORDS = { born: 'Date of birth', about: 'Interests' } as const;
