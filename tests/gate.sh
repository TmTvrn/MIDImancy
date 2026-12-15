#!/usr/bin/env bash
# The same checks as .github/workflows/pages.yml, in the same order.
# Run from the repository root. Prints one line per check and exits non-zero on the first failure
# unless --all is given, in which case every check runs and failures are summarized.
set -u
cd "$(dirname "$0")/.."
all=0; [ "${1:-}" = "--all" ] && all=1
failed=()
check(){
 local name="$1"; shift
 local start=$(date +%s%N) log
 log=$(mktemp)
 if "$@" >"$log" 2>&1; then
  printf 'PASS %6.1fs  %s\n' "$(( ($(date +%s%N)-start)/1000000 ))e-3" "$name"
 else
  printf 'FAIL %6.1fs  %s\n' "$(( ($(date +%s%N)-start)/1000000 ))e-3" "$name"
  tail -20 "$log" | sed 's/^/     /'
  failed+=("$name")
  if [ $all = 0 ]; then rm -f "$log"; exit 1; fi
 fi
 rm -f "$log"
}
check 'Spectrum studies' python3 tests/spectrum.py
check 'Glasshouse checksums' bash -c 'cd Samples/Glasshouse && sha256sum -c --quiet SHA256SUMS.txt'
check 'Rights manifest covers every tracked file' node tests/rights.mjs
check 'Build reproduces MIDImancy.html' bash -c 'python3 build.py && git diff --exit-code --stat -- MIDImancy.html'
for t in test.mjs cartridge-test.mjs handoff-test.mjs session-test.mjs museum-test.mjs tests/interchange.mjs tests/editor-keys.mjs tests/sampler.mjs tests/sf2.mjs tests/library.mjs tests/fuzz.mjs \
 tests/panel.mjs tests/flight.mjs tests/pocket.mjs tests/rework.mjs tests/production-space.mjs \
 tests/produce.mjs tests/contrast.mjs tests/controls.mjs tests/tree.mjs 'tests/tuning.mjs --full' 'tests/dsp.mjs --quick' tests/load.mjs; do
 check "node $t" node $t
done
if [ ${#failed[@]} -gt 0 ]; then echo "Gate failed: ${failed[*]}"; exit 1; fi
echo 'Gate passed'
