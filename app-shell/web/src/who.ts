/** The steps of the talk open to someone not signed in: the start (where Google is), watching, the test and joining. */
const BEFORE = new Set(['hello', 'watch', 'test', 'born', 'young', 'agree']);

/** Where the talk stands for who is there: without a person, a step that needs one goes back to the start. */
export const talkFor = (step: string, signedIn: boolean): string => (signedIn || BEFORE.has(step) ? step : 'hello');

/** After the topics: a plan that can be connected (or one OpenAI signed out) is asked next; otherwise the talk is ready. */
export const afterAbout = (plan: { connected: boolean; status?: 'ok' | 'reconnect' } | null | undefined): 'plan' | 'ready' =>
  (plan && (!plan.connected || plan.status === 'reconnect') ? 'plan' : 'ready');

/** Back from OpenAI: someone the plan step sent goes on at ready, whatever OpenAI said (the notice says how it went). */
export const backFromPlan = (chatgpt: string | null, fromPlanStep: boolean): 'ready' | null => (chatgpt && fromPlanStep ? 'ready' : null);
