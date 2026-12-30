# v5.0.0 — experimental R&D workbench

Consolidated release prepared at the user's deployment request. Physical GPU acceptance remains outstanding; CPU worker is the default and WebGPU remains opt-in experimental. Publication is subject to final CI and deployment verification.

## Implemented scope
- Bounded constant-density 2D and 3D finite-difference acoustic reference solvers, Ricker sources and receiver sampling.
- Multi-shot acquisition, constant-velocity straight-ray Kirchhoff migration and small-grid RTM cross-correlation reference imaging.
- Interactive laboratory in the structural geology workspace, with synthetic or current Earth model layer properties for a bounded 3D volume, plus heterogeneous regular-grid P-wave velocity JSON import and trilinear resampling.
- GPU DEM checkpoint capture, resume and JSON interchange (8 MiB limit); original model and simulation horizon required.
- GPU-built spatial hash-grid bitset index with deterministic candidate order, bond and previous-contact masks, and bounding-box rejection. Dense bond/history storage remains quadratic. CPU worker remains the default.

## Verified baseline before candidate versioning
GitHub Actions run [47730222093](https://github.com/amham2018/SeisModel-Studio/actions/runs/47730222093) on commit a6d3a89141dbbdbbdb11889198dc328feb864b1b passed the configured numerical, browser, bundle and export suite. Software WebGPU restart equivalence with nonzero contact history was demonstrated in previous run 47728156923. This is not physical GPU validation.

## Subsequent verified acceptance
- [47730998941](https://github.com/amham2018/SeisModel-Studio/actions/runs/47730998941): browser checkpoint backend guard and recovery.
- [47732518364](https://github.com/amham2018/SeisModel-Studio/actions/runs/47732518364): indexed versus dense GPU positions and counts at step 4; checkpoint restart regression.
- [47732953946](https://github.com/amham2018/SeisModel-Studio/actions/runs/47732953946): expanded 72- and 153-particle restart tests, including broken bonds and JSON interchange.

- [47733880902](https://github.com/amham2018/SeisModel-Studio/actions/runs/47733880902): regular-grid interpolation and acoustic propagation.
- [47734357844](https://github.com/amham2018/SeisModel-Studio/actions/runs/47734357844): browser volume upload, coverage rejection and recovery.

## Release limitations
- Spatial hash-grid indexing is implemented and software-tested. Dense mask traversal and quadratic history storage remain; measured physical GPU acceleration is not established.
- Project integration supports layer properties and origin-aligned regular 3D P-wave velocity grids (SI JSON, 8 MiB limit). Arbitrary meshes, coordinate transformations and full elastic volumes are not supported.
- No validated field imaging, production RTM adjoint, elastic 3D propagation or calibrated mechanical model is claimed.
- CPU checkpoint UI guard and recovery are tested; successful hardware GPU file interaction and broader geological benchmark validation remain outstanding.
- The final version requires its own regression and deployment verification.

Rollback reference: backup/v4.8.3-production at 0479138816d8475bcbcceffd4b984b57242b7468.

## Physical GPU acceptance procedure (outstanding)
On a machine with a physical WebGPU-compatible adapter, check out the exact candidate commit, install Node.js 22 and run:

```sh
npm install --no-save --package-lock=false playwright@1.51.1
npx playwright install chromium
HARDWARE_WEBGPU=1 REQUIRE_WEBGPU=1 node tests/dem-webgpu-browser.mjs
```

For PowerShell, set `$env:HARDWARE_WEBGPU='1'` and `$env:REQUIRE_WEBGPU='1'` before invoking Node. Preserve `test-output/dem-webgpu.json`, exact commit SHA, operating system, GPU and driver version. The mode rejects known software adapters and requires a non-fallback adapter report. Adapter metadata alone is not conclusive proof of physical execution; confirm the device using the host GPU diagnostic tools. Elapsed timings include setup and readback and are not a comparative speedup benchmark. Do not claim hardware acceptance until evidence is reviewed. CI requires WebGPU execution in software-requested mode; this does not substitute for the physical run.
