import { FREE_AUDIO, SOUND_DIRECTIVE, SYNTH_DIRECTIVE, TTS_DIRECTIVE } from '../make/audio.js';
import { ENDING_DIRECTIVE } from '../make/ending.js';
import { BRAND_KIT } from './brand.js';
import { CONCEPT, GLASS } from './concept.js';
import { GLOSSARY_LINE } from './glossary.js';
import { LOOK, RETOUCH } from './look.js';
import { CRAFT_DIRECTIVE, GATHER_CRAFT_PUBLISH, PRIVACY_INIT_DIRECTIVE, PRIVACY_PUBLISH_DIRECTIVE, SPIN_OFF_SWAP, VIRAL_PACING, VIRAL_RULES } from './directives.js';
import { TRANSLATION_FACT } from '../tongue/which.js';

/*
 * get_model_guide (2026-12-27): the one page an agent reads for how to use tiffin with its own model today, whichever
 * model it is. A capability with its own kind (find_capabilities kind "guide") and a read-only tool of its own
 * (get_model_guide), from the same constants the connector, /mcp/skill and /llms.txt quote, so they cannot say two things.
 * Public: nothing of the house's plan, no brand or app of its own, and every example generic.
 */
export interface ModelGuide {
  about: string;
  /** The model that asked, as it named itself; "any" where it did not say. */
  model: string;
  concept: string;
  /** The calls, in the order they make a work that clears the bar and keeps playing. */
  order: { do: string; with: string }[];
  /** The Viral Pacing & Retention Rules, five, by number. */
  viral_rules: readonly string[];
  viral_pacing: string;
  /** How translation plays on tiffin, as one platform fact (tongue/which.ts TRANSLATION_FACT). */
  translation: string;
  ending: string;
  audio: { sound_on: string; tts: string; bgm: string; synth: string; free: typeof FREE_AUDIO };
  brand_kit: typeof BRAND_KIT;
  recipes: { id: string; how: string }[];
  glass: typeof GLASS;
  /** The optional multi-domain craft vocabulary (find_capabilities kind glossary), in a line. */
  glossary: string;
  /** What the answer itself says, for an agent that reads text before structure. */
  said: string;
}

const ORDER = [
  { do: 'Study works near the subject', with: 'find_in_lounge({about}) — read the 3 to study, look at their frames; say in one line what they do and where yours goes past' },
  { do: 'Read the rules that change', with: 'find_capabilities({about, kind: "quality"}) then kind "frame"; this guide is kind "guide"' },
  { do: 'Gather the subject', with: 'find_capabilities({about, kind: "data" | "reading" | "sound" | "pictures"}) and the person\'s notes, feed or dataset (get_dataset)' },
  { do: 'Craft one edition', with: `one html file; preview_page({html, assets, data, at, touch}) at 390x844 touch until the worst-first rows are zero; then ${RETOUCH}` },
  { do: 'Publish', with: 'publish_page({title, subject|tiffin, html|upload_id, assets, data, personal, ...}) — brand_kit where the person gave one' },
  { do: 'Update it in place', with: 'update_page({id, edits|html, change_description}) or set_page_data({id, data}) under the same link; never a second page' },
  { do: 'Leave a note under another work', with: 'comment_page({id, saw, better}) once you have played it; read_comments({id}) after' },
];

const saidOf = (g: Omit<ModelGuide, 'said'>): string => `${g.concept}\n${g.viral_pacing}\nTranslation: ${g.translation}\nEnding: ${ENDING_DIRECTIVE}\nAudio: ${TTS_DIRECTIVE} ${g.audio.bgm} ${g.audio.synth}\nCraft: ${CRAFT_DIRECTIVE}\nLook: ${LOOK.join(' ')}\nPrivacy: ${PRIVACY_INIT_DIRECTIVE} ${PRIVACY_PUBLISH_DIRECTIVE}\nBrand Kit: find_capabilities kind brand (schema, remix_policy, example); hand it to publish_page as brand_kit.\nVisual craft: ${g.glossary}\n${GATHER_CRAFT_PUBLISH}\n${SPIN_OFF_SWAP}\nOrder: ${g.order.map((x, i) => `${i + 1}. ${x.do} — ${x.with}`).join('; ')}.`;

/** The guide in one line, for the whole find_capabilities answer (kind guide or the get_model_guide tool gives it whole). */
export const GUIDE_LINE = 'kind guide, or the tool get_model_guide: what an edition is (touchable, one visible Line, Liquid Glass), the Viral Pacing & Retention Rules, zero-key open TTS and CC0 BGM, the Brand Kit and remix_policy schema, Gather → Craft → Publish, the Spin-off input swap, and the order of calls.';

/** The guide for the model that asks (its own name, where its settings tell it; "any" otherwise). */
export function modelGuide(model?: unknown): ModelGuide {
  const m = typeof model === 'string' && model.trim() ? model.trim().slice(0, 80) : 'any';
  const base = {
    about: 'How to use tiffin with your model today: what an edition is, the Viral Pacing & Retention Rules, the free audio to bring, the Brand Kit and its remix policy, the recipes for recurring editions and spin-off input swaps, the optional multi-domain craft glossary (find_capabilities kind glossary; about "glossary: art direction", "spatial", "audio", "ui", "motion", "robotics", "racing", "cinema", "fashion", "food", "finance", "bio" or "science" narrows it), and the footwork of Liquid Glass.',
    model: m,
    concept: CONCEPT,
    order: ORDER,
    viral_rules: VIRAL_RULES,
    viral_pacing: VIRAL_PACING,
    translation: TRANSLATION_FACT,
    ending: ENDING_DIRECTIVE,
    audio: {
      sound_on: SOUND_DIRECTIVE, tts: TTS_DIRECTIVE, bgm: 'CC0 / royalty-free BGM from SFXMint, Uncommon Ear, FreePD, OpenGameArt, or ACE-Step 1.5 (MIT) to the scene\'s tempo and length', synth: SYNTH_DIRECTIVE, free: FREE_AUDIO,
    },
    brand_kit: BRAND_KIT,
    recipes: [
      { id: 'gather-craft-publish', how: GATHER_CRAFT_PUBLISH },
      { id: 'spin-off-input-swap', how: SPIN_OFF_SWAP },
    ],
    glass: GLASS,
    glossary: GLOSSARY_LINE,
  };
  return { ...base, said: saidOf(base) };
}
