-- Who keeps a work out of the Lounge where its maker has not said a word of it: 'agent', its agent alone, which sent lounge false,
-- or 'private', which sent it private (src/page/byitself.ts). NULL: nobody does, or its maker said so.
ALTER TABLE lounge_auto ADD COLUMN held TEXT;
