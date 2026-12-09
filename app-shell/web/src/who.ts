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
 * Google, found by getting to know the person (owner 12-09): never a button, never straight at them. After the topics the
 * agent is easy company first (morning or night; plain, never a counselor), then asks the one light thing that matters (what they check first when
 * they pick up the phone); only an answer that Google can serve gets the connection, with that answer as its reason.
 */
export type Keeps = 'calendar' | 'mail';
export type Day = 'morning' | 'night';
type Offered = readonly ('calendar' | 'gmail')[];
export const DAYS: readonly Day[] = ['morning', 'night'];
/** The agent's answer to morning or night: one plain line about when it will have things ready, never a feeling, never advice. */
export const dayWord = (day: Day): string => (day === 'morning' ? 'Then I’ll have it ready before you’re up.' : 'Then I’ll have it waiting when you are.');
/** The places Google can serve, as this deployment can read them: Gmail only where its scope is on. */
export const keepsAsked = (offered: Offered): Keeps[] => [...(offered.includes('calendar') ? ['calendar' as const] : []), ...(offered.includes('gmail') ? ['mail' as const] : [])];
/** What Google is asked for once that answer is given: only what the answer named. */
export const connectFor = (keeps: Keeps): 'calendar' | 'gmail' => (keeps === 'mail' ? 'gmail' : 'calendar');
/** After the topics: the getting-to-know only where there is a Google to be found for; else straight on to the AI they use. */
export const afterAbout = (offered: Offered): 'day' | 'model' => (keepsAsked(offered).length ? 'day' : 'model');
/** Back from Google: someone a reason step sent goes on at model, whatever Google said (the notice says how it went). */
export const backFromWorkspace = (workspace: string | null, fromWhy: boolean): 'model' | null => (workspace && fromWhy ? 'model' : null);
