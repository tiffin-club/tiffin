/** The stamps the agent can put on a line (drawn in stamps.tsx; named to the model in src/model/craft.ts). */
export const STAMPS = ['smile', 'grin', 'love', 'wink', 'wow', 'relief', 'thumbs', 'heart', 'spark'] as const;
export type StampId = (typeof STAMPS)[number];
