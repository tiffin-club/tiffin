import { lazy, type ComponentType } from 'react';

/* The way to what only the agent version shows (Extras.tsx): fetched where the person's place has agents, and nowhere else. */
type Extras = typeof import('./Extras.js');
export const extras = (): Promise<Extras> => import('./Extras.js');
const of = <K extends 'Living' | 'Plugins' | 'StageTalk' | 'Tokens' | 'HermesPage'>(k: K) => lazy(async () => ({ default: (await extras())[k] as ComponentType<Parameters<Extras[K]>[0]> }));
export const Living = of('Living'), Plugins = of('Plugins'), StageTalk = of('StageTalk'), Tokens = of('Tokens'), HermesPage = of('HermesPage');
