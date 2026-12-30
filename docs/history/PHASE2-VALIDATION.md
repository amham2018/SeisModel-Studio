# Phase 2 scientific validation

Development branch only; main and live deployment unchanged. No UI markup or styles changed.

## Changes
- PS procedural integration subdivides material intervals at layer, body and heterogeneity-cell boundaries and samples actual Vp, using layer-based Vs ratios. Imported grids retain partial-cell integration. PS depth output now places events at their physical conversion interface rather than an inconsistent apparent-depth formula. PP kinematics remain vertical acoustic travel times; elastic coefficients are angle-dependent amplitudes, not offset-dependent ray tracing. Imported elastic interfaces now consistently use the configured Vp/Vs ratio.
- Project loading rejects malformed layer schema and unsupported domain/dimension, blocks active jobs, snapshots controls, layer DOM nodes, geological arrays, imported grid and dataset before mutation, and restores them on synchronous application failures. Browser event ordering and complete visual rollback remain unverified.

## Executed checks
19 inline scripts compiled. The Phase 2 test body was executed against the committed HTML in a JavaScript isolate: 126 checks passed (11 existing analytical physics checks, 20 additional numerical/validation checks, catalog count, 89 attribute finite-output checks and six quantitative attribute assertions; counts overlap only as described by the test output). Run `node tests/phase2.mjs` and `node tests/phase1.mjs` from the repository root. Node wrappers themselves were not executed here.

Benchmarks: normal incidence, identical media, elastic energy flux, critical-angle detection, multilayer land/OBN PS, water reverberations, PSF normalization, four wavelet families and Nyquist rejection, Gassmann fluid substitution and invalid input, all 89 attributes on a small synthetic sinusoid plus constant and identical-trace checks.

## Remaining limitations
No browser/worker integration test, independent external Zoeppritz implementation comparison, full trace-level analytical benchmark, large-volume tests or exhaustive attribute numerical accuracy tests. Critical-angle production handling still rejects unsupported interfaces. PS amplitudes and depth convolution remain idealized; no full-wave propagation. Do not merge before integration validation.
