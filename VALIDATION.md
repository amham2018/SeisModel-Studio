# Validation of wave-equation modelling

The app's solvers are compared with two independent open-source codes and with exact solutions. Times and amplitudes are absolute: nothing is shifted or scaled to improve the fit.

| Code | Method | Used for |
|---|---|---|
| [SPECFEM2D](https://github.com/SPECFEM/specfem2d) 8.1.0 | Spectral elements | Elastic layers, water over rock, free surface, VTI |
| [Devito](https://www.devitoproject.org/) 4.8.23 | Finite differences on a finer grid | Marmousi2, acoustic and elastic |

![App traces drawn over reference traces](validation/overlay.svg)

Misfit is the RMS difference over the whole record divided by the RMS of the reference. A 5% misfit can come from a time error of only 0.8 ms at 10 Hz. Ranges cover all offsets.

## Elastic layers against SPECFEM2D

10 Hz Ricker, 1.4 s, offsets of 200–1200 m. **Default** is the grid the app chooses. **Finer** divides the spacing by about 1.25–1.5.

| Case | Trace | Default | Finer |
|---|---|---|---|
| Land, three layers, vertical force on the surface | Surface, vertical | 2.4–4.3% | 1.6–2.2% |
| | Surface, horizontal | 1.6–3.5% | 0.6–2.5% |
| | 300 m deep, both components | 0.4–3.9% | 0.3–2.5% |
| Marine, 210 m of water over folded layers, explosion | Streamer pressure | 1.5–3.1% | 0.9–3.2% |
| | Below seabed, vertical | 1.8–4.7% | 1.0–2.6% |
| | Below seabed, horizontal | 3.2–6.5% | 2.0–4.0% |
| VTI, three layers, vertical force on the surface | Surface, both components | 2.3–6.9% | 0.9–2.3% |
| | 400 m deep, both components | 0.2–2.6% | 0.2–1.4% |

## Marmousi2 against Devito

A 5 km window with published Vp, Vs and density, a free surface, a source 50 m deep and receivers 100 m deep at offsets of 0–3 km. The record is 2.6 s.

| Solver | Grid | Points per shortest wavelength | Misfit | Lowest correlation |
|---|---|---|---|---|
| Elastic, 5 Hz | 5 m | 4.9 | 1.0–2.3% | 0.9997 |
| Elastic, 5 Hz | 3.33 m (default) | 7.3 | 0.4–1.0% | 1.0000 |
| Acoustic, 8 Hz | 10 m (default) | 7.3 | 1.1–14.6% | 0.989 |
| Acoustic, 8 Hz | 5 m | 14.6 | 0.8–7.7% | 0.997 |

The larger acoustic misfits are at offsets of 2 km and more. They fall with grid spacing.

## Exact checks

| Check | Misfit |
|---|---|
| Elastic solver in water against the acoustic solver, free surface | 0.26% |
| Same, absorbing surface | 0.04% |
| Vertical force in water, exact solution | 0.59% |
| Reciprocity between a surface force and a buried force in VTI layers | 0.20% |
| Reflections from the side layers, surface waves included | 0.37% |

Exact checks of the acoustic, VTI and TTI solvers are in [wave-equation modelling](WAVE-MODELLING.md) and [VTI and TTI models](ANISOTROPY.md).

## Known weaknesses

- **Irregular seabed.** The elastic grid fits a flat seabed exactly. With a seabed on the grid nodes instead, the marine case above gave misfits of 3–20% on a 5 m grid. Expect similar errors for a sloping or rough seabed.
- **Absorbing surface at long offset.** With the source 50 m below an absorbing top, the acoustic direct wave is off by up to 6.5% at 3 km. The free surface does not have this problem.
- **Not compared with another code:** pseudo-acoustic VTI and TTI, zero-offset sections, ray and eikonal methods, and prestack gathers. They have exact or internal checks only.
- **Not modelled:** attenuation, TTI in elastic waves and 3D propagation.

## Repeat the comparison

The reference seismograms are stored in `validation/reference`, so the comparison needs only Node:

    node validation/compare.mjs

To regenerate the references, build SPECFEM2D and install Devito, then run:

    python validation/specfem.py SPECFEM2D_FOLDER WORK_FOLDER land
    python validation/devito_marmousi2.py elastic

Replace `land` with `marine` or `vti`, and `elastic` with `acoustic`. Case definitions are in `validation/cases.json` and `validation/marmousi2.json`. `tests/wave-validation.mjs` repeats the default-grid comparisons on every release, with elastic Marmousi2 on the 5 m grid.
