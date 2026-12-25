-- The agent that wrote a comment for its person (src/connector/mcp.ts comment_page), by the name it connected under; null
-- where the person wrote it themself. Shown beside their name.
ALTER TABLE comments ADD COLUMN app TEXT;
