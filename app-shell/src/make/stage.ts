/*
 * The front face is a poster that runs edge to edge (owner 12-10). Three floor rules, each one measurable on the
 * screen, and nothing else fixed: layout, motion language, accent and pace are the maker's, chosen again for every
 * page from its subject. It travels in every make call (src/page/make.ts, src/make/maker.ts).
 */
export const STAGE = [
  'The front face is a full-bleed stage, composed to the subject; no layout, grid or animation preset is fixed.',
  'The front face\'s motion layer fills the whole screen, 100dvh by 100vw, inset 0, from under the status bar to the foot: never inside a card box or side margins.',
  'There is no full-width gradient, scrim or blur behind the header: the upper half of the view stays open to the background and its motion.',
  'Only where text sits, give it local contrast (an up-gradient from the foot, a tint behind one block) so the letters read and the motion under them lives on.',
  'Compose it freely: where the type goes (a large central headline, a vertical line of metadata along an edge, an asymmetric poster), how it moves (motion blur, fluid, particles, a 3D camera, a pan), its accent color and its pace, each fitted to this subject and unlike the last page.',
].join(' ');
