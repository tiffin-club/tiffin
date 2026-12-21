-- The AI app that put a page up (security review 12-21, A2): an app let change pages changes those it made, and pages
-- the person made or put up before; never another app's. The app is its registration, with the registrations that return
-- answers to the same https host (src/connector/oauth.ts sameApp). Pages of before have none.
ALTER TABLE pages ADD COLUMN made_app TEXT;
