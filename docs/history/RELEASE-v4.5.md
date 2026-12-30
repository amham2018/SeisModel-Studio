# SeisModel Studio v4.5

## Changes
- Improved PP/PS modeling, project loading, ML synthesis consistency, horizon boundaries, ZIP limits and zero-energy dip handling.
- Shared memory preflight, deterministic source build, ordered source fragments and centralized project normalization.
- Automated scientific, browser, cancellation, project and independent export checks in CI.

## Verified baseline
[Phase 4 run #11](https://github.com/amham2018/SeisModel-Studio/actions/runs/47543048310): all steps passed. 126 focused scientific checks, five memory checks, 89 attributes exercised, time/depth independent SEG-Y/NPY/Parquet readers, 400 traces and 264400 depth samples. The preserved Phase 3 tag is v4.5-phase3-baseline.

## Limitations
Experimental convolutional R&D tool, not a full-wave simulator or production seismic processing system. Hardware GPU acceleration, multi-GiB stress, exhaustive independent scientific comparisons and complete ES-module isolation are not certified. Depth SEG-Y uses the documented millimetre convention. ML family batches are labeled train; independent families are required for validation/test.

## Distribution
Open index.html or use the GitHub Pages URL. The permanent repository name is SeisModel-Studio; future versions use Git tags. The live website is https://amham2018.github.io/SeisModel-Studio/. Developers rebuild with node scripts/build.mjs. See README.md, TUTORIAL.md and PHASE4-ARCHITECTURE.md.
