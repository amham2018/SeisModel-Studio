# SeisModel Studio v4.4 — validation history

## Original 26-model baseline (historical results)

These results predate the 50-model expansion, geological body changes, NPY/Parquet exporters and experimental R&D tools. They do not establish that the newer revision passes the same tests.

Tested on 2026-12-02 using headless Chromium and Playwright with the exact HTML content loaded directly. Direct local and simulated HTTPS navigation were blocked by the test environment. No hosted deployment was verified.

| Check | Observed result |
|---|---|
| Startup | 241 traces, 4 parallel workers |
| 3D depth modeling | 11 × 5 traces, 661 samples/trace, finite amplitudes |
| Thread reproducibility | Exact element-wise equality between 1 and 5 workers |
| Ricker, Ormsby, Klauder | Each generated finite amplitudes and exact equality across thread counts with combined effects enabled |
| Gaussian derivative | Finite amplitudes in a small 2D test |
| 21 benchmark-inspired models | Each generated 3 traces with finite amplitudes |
| 5 custom structural styles | Each generated 3 traces with finite amplitudes |
| Live update | Changing random noise to 35 triggered automatic generation and changed amplitudes |
| Time-domain 3D | 9 traces, 2201 samples/trace, finite amplitudes; velocity export remained depth-domain |
| Slice navigation | Crossline, inline and time slice controls selected correct display and displayed current line/sample coordinates |
| SEG-Y | IEEE format code 5, 661 samples/trace, 162220 bytes each for seismic and velocity |
| Combined download | ZIP contained synthetic_depth.sgy, interval_velocity_depth.sgy and metadata.json; all member CRCs valid |
| Geometry | First trace headers matched in seismic and velocity; CDP X/Y raw 50000000/300000000, IL/XL 1000/2000 |
| Runtime | No uncaught page errors observed in completed smoke tests |

Not tested exhaustively: individual effects in isolation, all rendering palettes, cancellation under heavy load, large-volume stress/performance, all export formats, Windows browsers, external reference availability, Omega import or hosted GitHub Pages. Numerical fidelity to published datasets is not claimed. Classic ZIP size limitations apply. Tests used the existing v4.4 application without modifying its modeling code.

## R&D upgrade — source inspection, 2026-12-02

Reviewed application blob `27600a910fc21b668538ec02f68ca4510efe3505` (commit `0334a9395628fb81308e699e34e9abc1a1df5191`).

| Check | Observed status |
|---|---|
| JavaScript syntax | All seven inline scripts compiled with the JavaScript Function constructor without syntax errors |
| R&D workflow | Source contains the R&D tab, independent body controls, import, attributes, QC, cube, batch and performance controls |
| Scientific self-test | Source contains the test handler; it was not executed in a browser |
| End-to-end browser execution | Not tested for this revision |
| All 50 models | New 24 models not independently exercised |
| NPY and Parquet | Independent NumPy/PyArrow read-back pending |
| New advanced effects and imported models | Numerical validation pending |
| GPU acceleration | Not implemented; availability detection only |

Syntax and source inspection do not establish runtime correctness.

## Required regression and acceptance tests

- Startup, automatic and manual updates, project save/load, every workflow tab, mobile/desktop layout and browser console errors.
- All 88 presets in 2D and 3D; monotonic layer boundaries and finite, positive material properties.
- Analytic single-interface reflectivity, vertical travel time, time/depth sample alignment, body boundaries, overlap and material contrast consistency.
- Independent body creation, update, delete, picking and project round-trip.
- Each new spatial effect separately and in combination, including Nyquist/aliasing behavior, missing traces and phase rotation.
- NPY import/export against known little/big-endian arrays; raw input dimensions; reject malformed and nonphysical grids.
- SEG-Y trace headers, sample values, units and geometry against an independent reader; NumPy and PyArrow read-back including multi-row-group Parquet.
- Attributes against analytic signals and known shifts; confirm units, local-window behavior, inline boundaries and reference definitions.
- Cube rotation, opacity, slice coordinates and thresholds; compare with 2D sections.
- ML ZIP integrity, seed reproducibility, matching clean/noisy geometry and ground truth, mask semantics, split behavior and cancellation.
- Single-worker versus multi-worker equality after worker configuration caching; memory, timing, direct-to-disk exports and browser compatibility.

Do not treat planned tests as completed tests. No scientific fidelity to original benchmark models is claimed.

## Enhanced migration smiles — focused JavaScript tests

Implementation commit: `1065ee8aecb7ef625fe6ed17452f772481608546`. All seven inline scripts passed JavaScript syntax compilation. The actual extracted migration-smile helper and RNG were executed with a controlled constant-velocity event-list stub. All 13 assertions passed: centre time/depth/amplitude, positive curvature, negative curvature, zero curvature, depth/time geometry consistency, taper, aperture cutoff, zero-strength bypass, polarity reversal, linear strength scaling, repeatability, finite 3D values and nominal depth-domain frequency cap. These are unit-level helper tests, not end-to-end modeling tests. Pending: browser UI and project round-trip, real worker execution and worker-count equality, layered and imported models, spatial sampling/aliasing, clean/noisy pairing and independent scientific interpretation.

## Surface-consistent amplitude compensation — focused checks

Implementation commit `7148059a98832552d4e14a963263efaca8284056`. All nine inline scripts passed syntax compilation. Eight focused assertions on the extracted gain estimator passed: zero-strength identity, correction direction, zero-mean log gain, dB bounds, half-strength scaling, dead-trace exclusion, finite 3D gains, and flat-field identity. Full browser integration, independent numerical validation, amplitude preservation on complex geology and old project load regression remain pending.
