# Phase 3 — software reliability

All changes are on dev/v4.5-phase1; no merge or deployment. UI markup and CSS remain unchanged.

## Added
- Shared memory preflight for legacy and advanced attributes, clean reference, processing, laboratory synthesis, property volumes, ML batches, uncertainty ensembles and Parquet exports. Uses retained buffer accounting and conservative estimated allocations. This is not a hard browser heap limit; transient allocations, GPU memory, disk usage and other paths remain outside full accounting.
- Playwright Chromium regression: startup, small 3D generation, one/all worker reproducibility, cancellation and recovery, malformed project rejection, saved and legacy project reload, application writer fixtures, CPU timing and GPU convolution correctness/backend/timing. The benchmark is a smoke benchmark, not production-scale throughput or guaranteed hardware GPU acceleration.
- Independent NumPy, PyArrow and segyio reader script verifies values, shape, geometry indices, time sampling and selected SEG-Y headers. Current fixtures are small time-domain 3D data; depth, multi-row-group and large-volume interoperability remain future coverage.
- GitHub Actions workflow on development branch pushes, pull requests into main and manual dispatch. CI uses Node 22, Python 3.11 and pinned test dependencies. Artifacts include fixture files and benchmark JSON.

## Run locally
```sh
node tests/phase1.mjs
node tests/phase2.mjs
node tests/memory.mjs
npm install --no-save --package-lock=false playwright@1.51.1
npx playwright install chromium
python -m pip install numpy==2.2.4 pyarrow==19.0.1 segyio==1.9.13
node tests/browser.mjs
python tests/validate_exports.py
```

## Verification status
19 inline scripts compiled; five extracted memory checks and all 126 Phase 2 checks passed in the connector JavaScript environment. Standalone Node wrappers, browser and independent Python read-back were not executed in that environment. A CI run was observed in progress; inspect Actions for final outcomes. Do not infer browser or export success from source checks. Main remains unchanged.
