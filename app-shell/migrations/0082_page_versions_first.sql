-- A page's first version and the ones its maker keeps outlast the clock (src/page/versions.ts). `kept`: 1 where its maker keeps
-- it. `shot`: the content id of tiffin's picture of the page as it then was, at vers/; '' where one was tried and could not be shot.
ALTER TABLE page_versions ADD COLUMN kept INTEGER NOT NULL DEFAULT 0;
ALTER TABLE page_versions ADD COLUMN shot TEXT;
