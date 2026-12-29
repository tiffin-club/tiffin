-- Who a person is to whoever sells memberships for tiffin (src/membership/polar.ts): a random id made the first time they go to pay, in
-- place of their own, so the seller is told nothing of who they are here.
ALTER TABLE people ADD COLUMN buyer TEXT;
CREATE UNIQUE INDEX people_buyer ON people(buyer) WHERE buyer IS NOT NULL;
