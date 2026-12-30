# Phase 1 stabilization (v4.5 development)
 
Branch: dev/v4.5-phase1. UI markup and styling unchanged; no production deployment or merge.

## Changes
- Extracted PS interval integration; imported grid integration now weights partial cells by actual traversed thickness. Procedural intervals use the existing event Vp and layer Vs ratio. PP event integration is unchanged. Full independent heterogeneous/elastic validation remains pending.
- ML batches now apply the same lateral processing stage as interactive generation to noisy and clean volumes. Clean configurations preserve Vp/Vs and elastic angle. All realizations of the selected geological family are conservatively marked train; create independent model families externally for validation/test. No automated grouped multi-family splitting yet.
- Project loading stages body and fault arrays and validates wavelet and model before replacing current geological state. Complete rollback for failures after UI assignment and strict project schema validation remain future work.
- Horizon export uses monotonic corrected earth-column boundaries rather than raw structural depths. Imported grid horizon semantics remain unchanged/unsupported as geological interpretation.
- ZIP32 writer preflights entry count, filename lengths, entry sizes, directory and total archive overhead.
- Legacy dip estimator ignores zero-energy correlations and returns zero when no valid lag exists.

## Focused verification
Run `node tests/phase1.mjs` from repository root. The suite compiles inline scripts and tests extracted helpers plus source-level integration wiring. During implementation, all 19 inline scripts compiled using JavaScript Function; four PS numeric checks and eight dip/ZIP/integration checks passed in the connector JavaScript environment. The Node runner itself was not executed. Browser regression, worker reproducibility, actual file round trips, large-volume behavior, and independent scientific checks remain required before merge.

## Compatibility
No UI controls removed or redesigned. Default branch remains unchanged. Existing ML consumers must account for the intentionally conservative split label. No claim of full-wave or prestack physical modeling.
