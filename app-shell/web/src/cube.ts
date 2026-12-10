/**
 * The two tabs are two faces of one cube (owner 12-10): Lounge on the front, Mine on the face to its right. Switching turns the
 * cube a quarter about its vertical axis. The profile's shelves (liked, favorites) ride Mine's face.
 */
export type Slot = 'lounge' | 'mine';

export const slotOf = (tab: string): Slot => (tab === 'lounge' ? 'lounge' : 'mine');

/** Where a face sits on the cube, in degrees about the vertical axis. */
export const faceAngle = (slot: Slot): 0 | 90 => (slot === 'mine' ? 90 : 0);

/** How far the cube has turned to show the tab's face: the opposite of that face's place. */
export const cubeAngle = (tab: string): 0 | -90 => (slotOf(tab) === 'mine' ? -90 : 0);
