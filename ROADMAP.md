# SeisModel Studio — development roadmap

## After v9.0

| Priority | Next development |
|---|---|
| 1 | Attenuation (Qp and Qs) and TTI in elastic waves |
| 2 | Irregular shot and receiver geometry, ocean-bottom layouts and SPS import |
| 3 | Every model, body and anisotropy option in every method and the command line |
| 4 | Projects that store imported grids, and a run report with versions, parameters and seeds |
| 5 | 3D wave equation with GPU or desktop computation |

The sections below are the history of earlier versions.

Status: December 2026, experimental v4.4 R&D workbench. At that time the project was a convolutional modeler without a wave-equation solver.

| Area | Implemented in source | Next development |
|---|---|---|
| Geology | 50 model choices, independent ellipsoid/box editor, material contrasts | Freehand polygons, drag/resize, independent categorical masks and more physically accurate bodies |
| QC | Histogram, central trace spectrum, clean/current comparison, RMS/peak, energy ratio | Phase/F-K spectra, RMS/SNR maps, time-shift and correlation QC |
| Attributes | Envelope, phase, frequency, sweetness, RMS, variance, adjacent-trace similarity, difference | Dip/azimuth, curvature, true multi-trace coherence, spectral decomposition, relative impedance |
| Spatial effects | Ten analytic effects | Irregular sampling, explicit aliasing and more accurate spatially varying wavelets |
| External models | NPY and raw float32 Vp, constant density | Parquet, RSF, CSV/XYZ, independent density grid and import QC |
| Visualization | Inline, crossline and horizontal slices (projected orthogonal cube removed) | Interactive 3D clipping, dual-dataset display and GPU rendering |
| ML | Seeded noisy/clean pairs, Vp/density/impedance and binary body mask | Independent geological randomization, facies/fault/salt/gas/karst labels, robust grouped splits, reproducible batch manifests |
| Performance | CPU workers, chunked trace generation, timing, direct NPY disk output | WebGPU compute, out-of-core volume modeling, streamed Parquet and ZIP64 |
| Validation | Historical baseline tests; new self-test controls and syntax check | Automated browser regression, independent scientific and file-format tests |

## Priorities

1. Stabilize the experimental upgrade and complete the regression checklist in [TEST-RESULTS.md](TEST-RESULTS.md).
2. Verify export interoperability, imported model geometry and clean/noisy pairing.
3. Expand interactive editing, QC and attribute accuracy.
4. Extend external formats and training labels.
5. Benchmark and implement larger-volume performance improvements.

Items in the final column are planned, not completed. No delivery dates are promised.

## Migration artifact refinement

Enhanced analytic migration smiles are implemented with independent strength, count, aperture, depth range, signed curvature, polarity, frequency scale and effective velocity-error controls. Migration swings remain separate. Focused helper tests passed; end-to-end regression, spatial aliasing and physical calibration remain pending. Optional reflector/fault-linked placement is future work.

## Amplitude compensation refinement

Replaced the two legacy SRAC/SCAD controls with a single surface-consistent post-stack amplitude compensation proxy. Focused gain-estimator checks passed; prestack source/receiver decomposition is outside the current post-stack architecture. Full regression remains pending.

## Interface refinement

The projected orthogonal cube panel was removed by request. The compact workstation design now uses consistent semantic button styling, responsive control grids and keyboard focus states. Full visual browser regression is still pending.
