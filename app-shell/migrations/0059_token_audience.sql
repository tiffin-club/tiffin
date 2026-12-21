-- A token's audience (security review 12-21, A2): the origin that issued it, the only one that takes it. Staging and
-- hermes share one D1, so until now a token one gave out was good on the other. Tokens of before have none and are
-- taken where they are used until their next refresh, which gives the new pair the origin it is refreshed at.
ALTER TABLE app_tokens ADD COLUMN audience TEXT;
