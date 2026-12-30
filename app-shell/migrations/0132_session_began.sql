-- When a sign-in was made. Its expires_at moves on as it is used (src/account/auth.ts goesOn), and this is what it is held to: a year at most.
-- NULL for one made before this was kept, which had never moved: thirty days before its expires_at.
ALTER TABLE sessions ADD COLUMN began_at INTEGER;
