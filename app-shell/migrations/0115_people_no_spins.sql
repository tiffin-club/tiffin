-- 1 for a person whose new works let nobody make a spin-off when they go to the Lounge (src/page/door.ts). Works already open are
-- not touched, and each work still opens and shuts by itself.
ALTER TABLE people ADD COLUMN no_spins INTEGER NOT NULL DEFAULT 0;
