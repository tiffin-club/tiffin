-- A refresh token's family (backend review 12-21, S2): every token that came from one consent shares one family, so a
-- refresh token used a second time ends them all. A used refresh token is kept, marked, for a week, to see it come back.
-- Tokens of before have no family; theirs is made on their next refresh.
ALTER TABLE app_tokens ADD COLUMN family TEXT;
ALTER TABLE app_tokens ADD COLUMN used_at INTEGER;
CREATE INDEX app_tokens_family ON app_tokens(family);
