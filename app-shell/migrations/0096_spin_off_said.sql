-- A yes to spin-offs from before remix_asked_at was kept is a yes its maker said (src/page/door.ts): it does not go with the Lounge.
UPDATE pages SET remix_asked_at = COALESCE(updated_at, made_at) WHERE remix_ok = 1 AND remix_asked_at IS NULL;
