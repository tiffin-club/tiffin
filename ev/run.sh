W=$PWD; mkdir -p ev/out/before ev/out/link ev/out/card; O=$W/ev/out
(ROOT=$W/before/app-shell OUT=$O/before node ev/ev/card-before.mjs > $O/card-before.txt 2>&1) &
(ROOT=$W/before/app-shell OUT=$O/before node ev/ev/link-before.mjs > $O/link-before.txt 2>&1) &
(ROOT=$W/before/app-shell OUT=$O/before node ev/ev/staging.mjs > $O/staging-before.txt 2>&1) &
wait
(cd link/app-shell && SHOTS=$O/link node tests/link.e2e.mjs > $O/link-after.txt 2>&1) &
(cd card/app-shell && SHOTS=$O/card node tests/card-sound.e2e.mjs > $O/card-after.txt 2>&1) &
wait
(cd card/app-shell && for t in card card-foot picker away; do node tests/$t.e2e.mjs > $O/e2e-$t.txt 2>&1; echo "exit $?" >> $O/e2e-$t.txt; done) &
(cd card/app-shell && npx vitest run 2>&1 | grep -E "FAIL|Error:|Tests" > $O/vitest-card.txt) &
wait; exit 0
