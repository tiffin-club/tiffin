/*
 * The curator's mark (owner 12-18, VC Lounge D5): a store tiffin, and every fork of it, carries the face of the person
 * who published it, drawn at the page's foot. As under a comment (src/marks/comments.ts), only a first name and the
 * picture they signed in with leave the server.
 */
export interface By { name: string; picture: string }

/** The mark for a curator's row (people.name, people.picture), or nothing where no one is named. */
export const curatorOf = (name: string | null | undefined, picture: string | null | undefined): { by?: By } => {
  const first = (name ?? '').trim().split(/\s+/)[0] ?? '';
  return first ? { by: { name: first, picture: picture ?? '' } } : {};
};
