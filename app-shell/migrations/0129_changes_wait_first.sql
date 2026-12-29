-- Every account has a change an app sends to a work others can open wait for their yes (src/page/confirm.ts), as a new one does from
-- here on (src/account/auth.ts), until they turn it off in Settings. Not a visit: somebody with no account has nowhere to say yes. No
-- change already up is touched, nor one on its way.
UPDATE people SET changes_wait = 1 WHERE email NOT LIKE '%@visit.invalid';
