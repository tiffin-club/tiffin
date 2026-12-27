/*
 * What tiffin is, said sharply (2026-12-27): a stage of interactive, touchable editions, each standing on one visible
 * Line (versions in a line, spin-offs as branches: an Original → Spin-off tree), its controls tactile Liquid Glass that
 * refracts and breaks through. Public: every connected agent reads it, so it holds no plan of the house's.
 */
/** The concept, whole, for find_capabilities kind guide, get_model_guide, /mcp/skill and /llms.txt. */
export const CONCEPT = 'tiffin is a stage of interactive, touchable editions: every page is something a person presses, bends and plays, never a still picture of one. Editions stand on one visible Line: versions in one line, spin-offs branching from the version they came from (an Original → Spin-off tree). Its controls are tactile Liquid Glass: the world behind refracts through the pressed lens (edge-concentrated refraction, a specular rim), and the screen breaks through as the work opens.';
/** The same in one sentence, for the connector's instructions, where every character is counted. */
export const CONCEPT_LINE = "tiffin: touchable editions on one visible Line (versions, spin-off branches), Liquid Glass controls that refract and break through. Keeps the web apps a person's agents make. ";
/** How a Liquid Glass control feels in a page (the mockup's refraction / breakthrough): the tokens an agent may draw with. */
export const GLASS = {
  lens: 'edge-concentrated refraction: a near-clear core (blur 0–1 px) and a bezel (outer ~14–18% of the control) that bends and compresses what lies behind it, as a convex pill lens does',
  rim: 'a 1–1.5 px specular highlight on the outer top/left rim, a second soft ring 2–4 px inside it, and the faintest chromatic tint where the bend turns',
  lift: 'a wide, soft elevation shadow (0 12px 30px -6px) and a tight contact shadow (0 2px 6px), so the glass floats above the page',
  press: 'on press scale(0.95) in 140 ms and let the inner highlight follow the finger; on release overshoot back in 420 ms',
  breakthrough: 'the pressed lens swells (scale 1.06) and the card edge clip-paths out to the whole screen in 320 ms as the glass clears like a lens wiping away',
  quiet: 'prefers-reduced-motion: skip the overshoot and the bend; fade in 150 ms',
  budget: 'at most 7 live lens (SVG filter or WebGL) instances on screen; drop to the CSS blur + rim fallback when a frame runs past 16.6 ms; phone devicePixelRatio capped at 1.5',
  fallback: 'Safari ignores backdrop-filter: url(); where it does, draw the lens in a WebGL shader over still covers, or use backdrop blur + rim rings + a press highlight that follows the pointer',
  fold: 'never a small blurred .tk-glass panel behind a control (refused: BANS)',
} as const;
