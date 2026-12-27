W=$PWD; mkdir -p ev/out/before ev/out/card; O=$W/ev/out
(ROOT=$W/before/app-shell OUT=$O/before node ev/ev/card-before.mjs > $O/card-before.txt 2>&1) &
(cd card/app-shell && SHOTS=$O/card node tests/card-sound.e2e.mjs > $O/card-after.txt 2>&1) &
wait
(cd before/app-shell && node tests/card-foot.e2e.mjs > $O/base-e2e-card-foot.txt 2>&1; echo "exit $?" >> $O/base-e2e-card-foot.txt; npx vitest run tests/canvas-html.test.ts 2>&1 | grep -E "FAIL|Tests" > $O/base-canvas.txt) &
(cd card/app-shell && node tests/card-foot.e2e.mjs > $O/e2e-card-foot.txt 2>&1; echo "exit $?" >> $O/e2e-card-foot.txt; node tests/line-chat.e2e.mjs > $O/e2e-line-chat.txt 2>&1; echo "exit $?" >> $O/e2e-line-chat.txt) &
wait; exit 0
