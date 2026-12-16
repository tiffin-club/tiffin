-- The five gates a page was kept under (G1 bundle, G2 boot, G3 pixels, G4 two faces, G5 390 by 844), as measured:
-- JSON {g1..g5: 'pass'|'fail'|'unchecked', says, repair, at}; NULL where the page was never judged (a person's own upload,
-- or made before the gates). The pictures of a repair are in R2 (pages/{id}/gate/), not here.
ALTER TABLE page_meta ADD COLUMN gate TEXT;
