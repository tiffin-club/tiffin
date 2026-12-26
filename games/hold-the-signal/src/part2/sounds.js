import { SOUNDS as ALL } from '../sounds.js';

// made by tools/sound/foley.py: the camera and the line, in a file of their own beside the effects every part has
export const SOUNDS = { ...ALL, more: 'foley.mp3', at: { ...ALL.at, ...{"shut": [0.06, 0.3345, "foley.mp3"], "flash": [0.4945, 1.4704, "foley.mp3"], "ready": [2.0649, 0.0488, "foley.mp3"], "wind": [2.2137, 0.6, "foley.mp3"], "flow": [2.9137, 0.62, "foley.mp3"]} } };
