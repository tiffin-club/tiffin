W=$PWD; mkdir -p ev/out/after; O=$W/ev/out
(ROOT=$W/head/app-shell OUT=$O/after timeout 200 node ev/ev/staging.mjs > $O/staging-after.txt 2>&1) &
(ROOT=$W/head/app-shell OUT=$O/after timeout 300 node ev/ev/row-staging.mjs > $O/row-staging.txt 2>&1) &
wait; exit 0
