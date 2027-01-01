#!/usr/bin/env bash
# The checks CI runs before publishing. Run from anywhere in the repository.
# The build goes first, independent tests share the available cores, and the
# block-timing test runs alone at the end so other work cannot skew it.
# Every check runs; failures print their output and the script exits non-zero.
# GATE_JOBS sets the number of parallel jobs. --all is accepted for old callers.
set -u
cd "$(dirname "$0")/.."
jobs=${GATE_JOBS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 2)}
logs=$(mktemp -d);trap 'rm -rf "$logs"' EXIT
export logs
check(){
 local name="$1" start log;shift
 start=$(date +%s%N);log="$logs/$(echo "$name" | tr -c 'A-Za-z0-9\n' _)"
 if "$@" >"$log" 2>&1;then local state=PASS;else local state=FAIL;echo "$name" >>"$logs/failed";fi
 local ms=$(( ($(date +%s%N)-start)/1000000 ))
 { printf '%s %6.1fs  %s\n' $state "${ms}e-3" "$name"
   [ $state = FAIL ] && tail -20 "$log" | sed 's/^/     /'; } | cat
 return 0
}
one(){ case "$1" in
 spectrum) check 'Spectrum studies' python3 tests/spectrum.py;;
 checksums) check 'Glasshouse checksums' bash -c 'cd Samples/Glasshouse && sha256sum -c --quiet SHA256SUMS.txt';;
 rights) check 'Rights manifest covers every tracked file' node tests/rights.mjs;;
 *) check "node $1" node $1;;
esac; }
export -f check one
check 'Build reproduces MIDImancy.html' bash -c 'python3 build.py && git diff --exit-code --stat -- MIDImancy.html'
# Longest first, so the parallel stage ends evenly.
printf '%s\n' 'tests/dsp.mjs --quick --half 1' 'tests/dsp.mjs --quick --half 2' tests/controls.mjs tests/fuzz.mjs 'tests/tuning.mjs --full' \
 tests/panel.mjs tests/produce.mjs tests/tree.mjs tests/workstation.mjs tests/interchange.mjs tests/sampler.mjs tests/contrast.mjs \
 tests/acoustics.mjs tests/cartridges.mjs tests/handoff.mjs tests/session.mjs tests/autosave.mjs tests/workflow.mjs tests/flight-edit.mjs tests/banks.mjs tests/editor-keys.mjs tests/parts.mjs tests/sf2.mjs \
 tests/library.mjs tests/blood.mjs tests/dsp-blood.mjs tests/catalog.mjs tests/pianos.mjs tests/modeled.mjs tests/meter.mjs tests/render.mjs tests/voice.mjs tests/compare-notes.mjs tests/opinion.mjs tests/repair.mjs tests/packs.mjs tests/ear.mjs tests/style.mjs tests/flight.mjs tests/pocket.mjs tests/polish.mjs tests/foundry.mjs tests/rework.mjs tests/production-space.mjs spectrum checksums rights |
 xargs -d '\n' -P "$jobs" -I{} bash -c 'one "$1"' _ {}
check 'node tests/load.mjs' node tests/load.mjs
if [ -s "$logs/failed" ];then echo "Gate failed: $(paste -sd, "$logs/failed")";exit 1;fi
echo 'Gate passed'
