import type { Fetch } from '../../store/read.js';
import type { Scope } from '../oauth.js';
import type { McpEnv } from './env.js';

/** One tool call, as each answer is given it: who asks and by which app, what the person let it do, and what it sent. */
export interface Call { env: McpEnv; who: { person: string; app: string; scopes: Scope[] }; /** The app's name, as it registered. */ app: string; /** What the app's writes are stamped with. */ by: string; origin: string; get: Fetch; name: string; args: Record<string, unknown> }
