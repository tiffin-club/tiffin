import { appOf } from './app.js';

/* What staging and production run: uploading, checking, keeping, playing and passing on. Nothing here makes a page. */
const app = appOf();
export const handle = app.handle;
export default app.worker;
