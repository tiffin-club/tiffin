// Which part of the app answers which part of the mock, and in which step of the screen spec it is judged. A part of a later
// step is measured and listed as "not yet"; it never counts as passed. Names here are neutral: the mock's words are not.

/** The step being built: parts up to it are judged. */
export const STEP = 2;

export const PARTS = [
  // The ground and the type everything stands on.
  { step: 2, scene: 'lounge', name: 'ground', mock: '.dev', app: 'body', only: ['ground'] },
  { step: 2, scene: 'lounge', name: 'base type', mock: '.dev', app: 'body', only: ['type', 'color'] },
  // The two places.
  { step: 2, scene: 'lounge', name: 'places: glass', mock: '.lg.nav', app: '.tabs', only: ['ground', 'radius'] },
  { step: 2, scene: 'lounge', name: 'places: thumb', mock: '.lg.nav .thumb', app: '.tabs .thumb', only: ['ground', 'radius'] },
  { step: 2, scene: 'lounge', name: 'places: word', mock: '.lg.nav button:first-of-type', app: '.tabs button[aria-current]', only: ['type', 'color'] },
  { step: 5, scene: 'lounge', name: 'places: where and how big', mock: '.lg.nav', app: '.tabs', only: ['box'] },
  { step: 5, scene: 'lounge', name: 'name of a work', mock: '.roll .nm', app: '.work-name, .card-name', only: ['box', 'type', 'color'] },
  // Settings: its ground, its group title, its row and its one-of-three.
  { step: 2, scene: 'me', name: 'settings: ground', mock: '.dev', app: '.pf', only: ['ground'] },
  { step: 2, scene: 'me', name: 'settings: group title', mock: '.set h3', app: '.pf-sec h2', only: ['type', 'color'] },
  { step: 2, scene: 'me-look', name: 'one of three: track', mock: '.seg', app: '.pf-seg', only: ['ground', 'radius'] },
  { step: 2, scene: 'me-look', name: 'one of three: chosen', mock: '.seg button[aria-pressed="true"]', app: '.pf-seg button[aria-checked="true"], .pf-seg button[aria-selected="true"]', only: ['ground', 'radius', 'type', 'color'] },
  { step: 2, scene: 'me-look', name: 'one of three: other', mock: '.seg button[aria-pressed="false"]', app: '.pf-seg button[aria-checked="false"], .pf-seg button[aria-selected="false"]', only: ['type', 'color'] },
  { step: 11, scene: 'me', name: 'settings: row', mock: '.set .ro', app: '.pf-row', only: ['size', 'type', 'color'] },
];

/** How a press gives: the scale held while a finger is down (x, y), read after it has settled. */
export const PRESSES = [
  { step: 2, scene: 'me-look', name: 'one of three gives', mock: '.seg button[aria-pressed="false"]', app: '.pf-seg button[aria-checked="false"], .pf-seg button[aria-selected="false"]' },
];

export const SCENES = ['lounge', 'me', 'me-look', 'play', 'full', 'pause', 'mine', 'index'];
