/*
 * How a work is looked at while it is made and once more before it goes up (2026-12-30): the few principles of art
 * direction an agent needs with no second call, said short. One list, quoted by /mcp/skill (MAKE) and get_model_guide,
 * so the two cannot say different things; the terms behind each line are in the glossary (about "glossary: art
 * direction", src/connector/glossary.ts). Principles and what to look for, never a number to hit or a kind of work to be.
 * Each line stays under 320 characters (tests/skill.test.ts).
 */
export const LOOK: readonly string[] = [
  'weight: the lead alone holds the strongest colour and contrast; everything around it is quieter and closer in hue. Large shapes read first, then the middle ones; fine detail only where the eye rests, and the rest left calm.',
  'tone: base colours sit between the extremes, so light and accents still have somewhere to go; a shadow takes the colour of its air, not flat black; light bounced into it stays below the lit side.',
  'way in: brightness, shape and placement show what to touch first and where to go next, not a badge, an arrow or "tap here"; the accent colour is on what answers a touch and on nothing else; what is closed looks closed.',
];
/** The pass between the last preview and publishing: a model asked to look again adds, so this one takes away. */
export const RETOUCH = 'retouch before publishing: look at each frame as a picture. Colour shouting everywhere, or shadows gone flat black? Is the first touch clear with every label covered? What can come out? Take it out, preview again.';
