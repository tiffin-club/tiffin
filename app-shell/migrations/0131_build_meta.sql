-- What a work took to make, as its maker says it (src/page/build.ts): {active_time_min, total_tokens, cache_hit_pct, est_cost_usd, threads,
-- pricing_basis, note} as JSON, each where it was said. Public, in its Details; NULL for a work that says nothing of it.
ALTER TABLE page_terms ADD COLUMN build_meta TEXT;
