-- What a token lets its app do (security review 12-21, A2): a space-separated list of pages:create, pages:edit,
-- pages:trash, datasets and journal, as the person allowed it on the consent screen. Tokens of before have none: they
-- keep the one scope there was, tiffins, which is all of these.
ALTER TABLE app_tokens ADD COLUMN scope TEXT;
