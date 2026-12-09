import { describe, expect, it } from 'vitest';
import { talkFor } from '../web/src/who.js';

/*
 * Owner 12-09 (IMG_2246): signed out, the talk stayed on "your tiffin is on" with no way to sign in with Google again.
 * The talk follows who is there: without a person, any step that needs one goes back to the start, where Google is.
 */
describe('the talk after signing out', () => {
  it('a signed-in step goes back to hello, where Google is offered', () => {
    for (const step of ['home', 'about', 'talk', 'align', 'made', 'apps', 'link']) expect(talkFor(step, false)).toBe('hello');
  });
  it('the steps before signing in stay where they are', () => {
    for (const step of ['hello', 'watch', 'test', 'born', 'young', 'agree']) expect(talkFor(step, false)).toBe(step);
  });
  it('signed in, the talk is left alone', () => {
    for (const step of ['home', 'about', 'hello']) expect(talkFor(step, true)).toBe(step);
  });
});
