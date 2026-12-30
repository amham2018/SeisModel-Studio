#!/usr/bin/env bash
# Every test, one after another. A failure does not stop the others. Used by the full test on GitHub.
set -u
mkdir -p test-output/logs; passed=0; failed=(); out=${GITHUB_STEP_SUMMARY:-/dev/null}; begin=$SECONDS
printf '| Test | Result | Time |\n|---|---|---|\n' >> "$out"
one(){ # name, command…
 local name=$1 from=$SECONDS log="test-output/logs/$(echo "$1" | tr -c 'A-Za-z0-9._\n' '-').log"; shift; echo "::group::$name"
 if timeout 2400 "$@" > "$log" 2>&1; then passed=$((passed+1)); r=Passed; else r=FAILED; failed+=("$name"); fi
 tail -n 40 "$log"; echo '::endgroup::'; echo "$r  $name  $((SECONDS-from)) s"; [ "$r" = FAILED ] && { echo "::error title=$name::$(grep -v '^ *at ' "$log" | tail -n 6 | cut -c1-300 | tr '\n' ' ')"; }
 echo "| $name | $r | $((SECONDS-from)) s |" >> "$out"
}
one 'Build is up to date' node scripts/build.mjs --check
[ -n "${PREVIOUS_RELEASE:-}" ] && one 'Release version' node scripts/build.mjs --check-release "$PREVIOUS_RELEASE"
for t in tests/*.mjs tests/*.cjs; do case $(basename "$t") in forward-lib.mjs|wave-validation.mjs) continue;; dem-webgpu-browser.mjs) one "$t" env REQUIRE_WEBGPU=1 node "$t"; continue;; esac; one "$t" node "$t"; done
one 'Exports read by segyio and pyarrow' python tests/validate_exports.py
one 'Wave validation, Marmousi2 elastic' node tests/wave-validation.mjs marmousi2-elastic
one 'Wave validation, other cases' node tests/wave-validation.mjs land marine vti tti attenuation marmousi2-acoustic
one 'Comparison with published results' node validation/compare.mjs
echo "$passed passed, ${#failed[@]} failed in $(((SECONDS-begin)/60)) min." | tee -a "$out"; printf '%s\n' "${failed[@]:-}"; [ ${#failed[@]} -eq 0 ]
