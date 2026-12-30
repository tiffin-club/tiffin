import type { StoreEnv } from '../../store/routes.js';
import type { SquirrelEnv } from '../../squirrel/routes.js';
import type { MoreTools } from '../more.js';
import type { CSideEnv } from '../../make/capture.js';

/** What the connector's Worker is given. */
export interface McpEnv extends StoreEnv, CSideEnv, SquirrelEnv { /** 'on' where a request is carried with nobody signed in (src/carried/visit.ts). */ VISITS?: string; /** The host where an AI makes with nobody signed in (src/carried/open.ts). */ OPEN_HOST?: string; /** What this place adds to the tools here (more.ts). */ MORE?: readonly MoreTools[]; DB?: D1Database; R2?: R2Bucket; APP_ORIGIN?: string; /** 'hermes' on hermes.tiffin.club, which alone serves the Claude Code plugin (pluginNotice). */ PLACE?: string; /** The built app's static files, which hold the exemplars' frames (exemplars.ts). */ ASSETS?: Fetcher; /** Makes a cover small enough to stand beside others in an answer (page/card.ts). */ IMAGES?: ImagesBinding }
