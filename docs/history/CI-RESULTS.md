# CI verification — December 5, 2026

## Run #4
[GitHub Actions run](https://github.com/amham2018/SeisModel-Studio/actions/runs/47534608748), commit 1d90cde2f6960d6540b00eeaa1ec778c809bcf3c, job 145719144882: failure.

Observed job logs confirm Phase 1 focused checks, all 126 Phase 2 checks, and five memory checks passed under Node 22.23.5. Playwright npm installation succeeded. Chromium dependency installation failed because ubuntu-latest resolved to Ubuntu 26.04, unsupported by Playwright 1.51.1. Python reader installation, browser regression and independent export checks were skipped; no output artifacts were produced.

## Correction
Commit 0ca904ab3d1f2ff775bab28ed842170a4ac5846c pins the runner to ubuntu-24.04. Application code and main are unchanged. A successful post-fix run is required before claiming browser, SEG-Y, NumPy, or Parquet validation. No test was disabled or marked optional.

## Runs #5 and #6 — browser project-load blocker
Ubuntu pin resolved browser installation. Run #6 (47534937951) passed the Node suites and Python dependency installation but failed at browser project restoration; independent reader checks were skipped. Source inspection identified a deterministic status race: the loader wrote its success message and immediately dispatched a document change, whose live-change listener replaced that message synchronously. The browser test was polling for the overwritten message.

Corrections: 26086949dc9600acc4939381dcce89e6f894f3a2 moves the completion status after the change notification and emits an explicit success/failure event. f4964eb35b128286f16a30826a2e7987276d2867 uses that event in the regression, asserts restored samples for both current and legacy projects, and captures failure JSON and screenshot artifacts. All 19 inline scripts compiled after the application change. A new CI result is required to establish actual browser and export success. No changes to main.

## Phase 4 acceptance
[Run #11](https://github.com/amham2018/SeisModel-Studio/actions/runs/47543048310) completed successfully. Logs confirm 126 scientific checks, five memory checks, browser regression, 264400 depth samples and independent NumPy/PyArrow/segyio read-back for both time and depth. Multiple Parquet row groups and oversized survey rejection passed as part of the suite. CPU 3.6 ms and convolution 2.6 ms (CPU or hybrid fallback); no hardware GPU claim.
