---
name: make-tiffin
description: Make a brand's own online store into a tiffin in the person's own tiffin account, with the tiffin MCP server's make_tiffin tool. Use when the person gives a store's address (such as https://m.yarn-a.com/) and wants it as a tiffin, or asks what tiffins they made.
---

# Make a tiffin from a store

A store tiffin is a cover in motion, then one page per product, each built to be bought from. It lands in the
signed-in person's tiffin (Mine). The first call asks them to sign in to tiffin with Google, once.

1. Before calling, ask the person two things, in one short question each, unless they already said:
   - how many product pages after the cover: one to six (no more than the products that could lead);
   - which product should lead, if they have one in mind.
2. Call `make_tiffin` with `url`, and `pages` and `lead` when known. Without them, the best product leads three pages.
3. Give the person the address it returns. If they did not name a lead, show the products that could lead; if they
   pick one, call `make_tiffin` again with that `lead` and the same `pages`.
4. `my_tiffins` lists what they made, newest first.

Read the products, prices and photos only from what the tool returns; never describe a store from memory.
