-- Profile (owner 12-09: settings as Campsite's): the name a person chose to be shown, cleared back to Google's; and
-- their photo: NULL shows Google's, 'none' shows none, any other value is the R2 key under photos/ of one they gave.
ALTER TABLE people ADD COLUMN shown_name TEXT;
ALTER TABLE people ADD COLUMN photo TEXT;
