# Validation of wave-equation modelling

The app's solvers are compared with two independent open-source codes and with exact solutions. Times and amplitudes are absolute: nothing is shifted or scaled to improve the fit.

| Code | Method | Used for |
|---|---|---|
| [SPECFEM2D](https://github.com/SPECFEM/specfem2d) 8.1.0 | Spectral elements | Elastic layers, water over rock, free surface, VTI, TTI, attenuation |
| [Devito](https://www.devitoproject.org/) 4.8.23 | Finite differences on a finer grid | Marmousi2, acoustic and elastic; a 3D acoustic shot; the equation engine |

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
| TTI, three layers dipping 30°, −45° and 0°, vertical force on the surface | Surface, both components | 1.4–3.6% | 0.6–2.7% |
| | 400 m deep, both components | 0.7–4.0% | 0.8–4.1% |
| Attenuation, Qp/Qs of 30/15, 60/40 and 150/100, vertical force on the surface | Surface, both components | 3.8–11.0% | 4.1–11.2% |
| | 300 m deep, both components | 2.2–6.2% | 2.3–6.4% |

**Why attenuation misfits are larger.** They do not fall on a finer grid. Both codes approximate constant Q with three relaxation mechanisms, but choose them differently. With the values SPECFEM2D uses, this solver gives 1.0–8.1% on the default grid. At the largest offset the remaining difference is mostly a time shift of about 1 ms. Leaving attenuation out of this case gives misfits of 63–1255%.

## Marmousi2 against Devito

A 5 km window with published Vp, Vs and density, a free surface, a source 50 m deep and receivers 100 m deep at offsets of 0–3 km. The record is 2.6 s.

| Solver | Grid | Points per shortest wavelength | Misfit | Lowest correlation |
|---|---|---|---|---|
| Elastic, 5 Hz | 5 m | 4.9 | 1.0–2.3% | 0.9997 |
| Elastic, 5 Hz | 3.33 m (default) | 7.3 | 0.4–1.0% | 1.0000 |
| Acoustic, 8 Hz | 10 m (default) | 7.3 | 1.1–14.6% | 0.989 |
| Acoustic, 8 Hz | 5 m | 14.6 | 0.8–7.7% | 0.997 |

The larger acoustic misfits are at offsets of 2 km and more. They fall with grid spacing.

## A 3D shot against Devito

A volume of 1000 by 800 by 800 m with a dipping bed, a salt ball of 4300 m/s and changing density. The wavelet has a peak of 12 Hz, the record is 0.8 s, and the edges absorb. The app runs on its default grid (10 by 10 by 15.7 m), Devito on 12.5 m with order 12 in space and a short time step.

| Offset | Misfit | Amplitude, app over Devito |
|---|---|---|
| 100 m | 0.2% | 0.9996 |
| 200 m | 0.3% | 0.9995 |
| 316 m | 0.5% | 0.9991 |
| 500 m, along the line | 0.6% | 0.9990 |
| 500 m, oblique | 0.6% | 0.9989 |
| 671 m | 0.8% | 0.9989 |

In plain rock, where the answer is exact, the app is off by 0.15% and Devito with these settings by 0.2–1.5%, so much of the difference is likely to come from the reference. With twice the time step in Devito the misfit of all traces was 0.82% in place of 0.55%. The absorbing zone of the reference starts 400 m outside the model, because a zone that touches the model changed the far traces by several percent.

This covers acoustic waves on the processor. `tests/wave-volume-reference.mjs` repeats it.

## The equation engine against Devito

**Waves → Equation engine** writes its own code from equations that are typed as text. Three of its ready equations shoot a 2D earth of 2.4 by 1.6 km with a dipping bed and a salt body of 4300 m/s. The wavelet has a peak of 8 Hz, the record is 1.4 s, both programs use 10 m cells, and the receivers are 160 m below the shot at offsets of 0 to 1.6 km.

| Equations | Misfit of all traces | Smallest and largest of one receiver |
|---|---|---|
| Acoustic with changing density | 0.12% | 0.08–0.29% |
| Elastic, mean stress | 0.12% | 0.08–0.29% |
| Tilted anisotropy (TTI) | 1.14% | 0.04–1.48% |

The elastic case is displacement of fourth order in time here, and velocity and stress in Devito. In the TTI case the anisotropy fades out around the shot in both programs, so that the slow S wave of these equations is not excited there. Devito runs with 64 bits and 2.6 km of extra rock on all sides, because rounding and echoes of its simple absorbing zone otherwise changed the reference by several percent.

### The graphics card

`tests/equation-gpu.mjs` shoots all 49 equations of the library as WebGPU programs and on the processor. Records and last pictures differ by less than 0.01%, records by at most 0.002%. This is run on a software adapter, so it checks the numbers, not the speed of a card.

### Inversion with any equations

The gradient comes from the loops of the engine read backwards, so no equation needs its own. `tests/equation-inversion.mjs` checks it:

| Check | Result |
|---|---|
| Gradient against small changes of the rock, ten equations, every property they hold | within 1.6% |
| Elastic pressure records of rock without S waves, explained by the acoustic equation with density | 1.1% left |
| The same with S waves | 36% left, which is physics |

Two of these equations are written in different ways, so the second row also checks one against the other. A search with the same equations as the records is an easy case. It shows that the method works, not what real data would give.

**Compare** over seven earths, elastic pressure records, 3 km wide and 1.2 km deep, 4 shots, one band at 3 Hz, 5 steps, S velocities raised to at least 600 m/s. Error of the P velocity at the start and at the end:

| Earth | Acoustic, constant density | Acoustic, changing density | Elastic |
|---|---|---|---|
| Marmousi-inspired | 11.5 → 15.4% | 11.5 → 18.6% | 11.5 → 10.0% |
| Delta with growth faults | 6.0 → 5.7% | 6.0 → 5.7% | 6.0 → 5.3% |
| Prograding shelf and valleys | 7.0 → 6.1% | 7.0 → 6.6% | 7.0 → 6.0% |
| Rift with tilted blocks | 5.2 → 5.0% | 5.2 → 5.4% | 5.2 → 4.7% |
| Carbonate platform and reefs | 10.8 → 10.5% | 10.8 → 10.7% | 10.8 → 10.2% |
| Salt walls under chalk | 18.7 → 19.0% | 18.7 → 19.0% | 18.7 → 18.7% |
| CO₂ storage site | 6.6 → 6.3% | 6.6 → 6.6% | 6.6 → 6.2% |

These runs used the S velocity of that time for the Marmousi-inspired earth, Vp / 1.8 everywhere. That is far too stiff for soft seabeds and causes most of its failure: with slow S waves in the top 100 m only, the error with constant density stays at 11.5% instead of 17.2% (on a finer grid). With Vp / 1.8, the delta and the shelf fail too, 6.2 → 6.9% and 7.1 → 8.6%. Since version 15.69 new models have slow S waves in soft beds.

The elastic search is given the true S velocity and density. The strong failure of the acoustic searches appears in one earth only, and the raised S velocities make the elastic effects weaker than in soft sediments. One band and few shots are not enough for a general statement.

### The library

`tests/equation-library.mjs` checks all 49 ready equations, each in the way its card says:

| Label | Check | Result |
|---|---|---|
| Compared with Devito | the table above | 0.1–1.1% |
| Exact wave | line source in uniform rock, also with flow, drag, Q or a free surface; Love waves also by their speed in a slow layer | 0.05–0.7%, Love speed 1.7% at 4 Hz |
| Exact speeds | P and S speeds in seven directions, from rotated stiffness tensors, linear slip, Backus’ mean and Biot’s 2 by 2 problem | below 0.01% |
| Separate runs | difference and scattering equations against separate shots; Born orders against weak contrasts | 0.0–2.3% |

Exact speeds test the equation, not every amplitude. The elastic solver itself is compared with Devito above.

Against the exact wave of a line source in uniform rock the engine is off by 0.12–0.20%, with and without a free surface. The equations with loss are compared with exact waves, not with another program. `tests/equation-engine.mjs` repeats all of this.

## Exact checks

The window **Results › Proof** repeats twelve of these problems in the browser, with the version that is running, and draws the answers over the exact ones. Two more compare the graphics card with the processor and with an exact 3D wave. The table and the pictures can be saved.

![Answers of the program over exact answers](docs/v10/proof.png)

| Check | Misfit |
|---|---|
| Elastic solver in water against the acoustic solver, free surface | 0.26% |
| Same, absorbing surface | 0.04% |
| Vertical force in water, exact solution | 0.59% |
| Reciprocity between a surface force and a buried force in VTI layers | 0.20% |
| P wave in a solid with Qp of 25, propagated from 300 m to 1100 m, exact solution | 0.03% |
| Reciprocity between a surface force and a buried force in tilted layers with attenuation | 0.38% |
| Reflections from the side layers, surface waves included | 0.37% |

Exact checks of the acoustic, VTI and TTI solvers are in [wave-equation modelling](docs/wave-modelling.md) and [VTI and TTI models](docs/anisotropy.md).

## Known weaknesses

- **Irregular seabed.** The elastic grid fits a flat seabed exactly. With a seabed on the grid nodes instead, the marine case above gave misfits of 3–20% on a 5 m grid. Expect similar errors for a sloping or rough seabed.
- **Absorbing surface at long offset.** With the source 50 m below an absorbing top, the acoustic direct wave is off by up to 6.5% at 3 km. The free surface does not have this problem.
- **Strong contrasts at the model edges.** Random blocks with extreme contrasts can make the absorbing layers unstable. The run then repeats with stronger layers. In a layered test, the strongest setting raised edge reflections from under 1% to 5–32% of the trace, most at long offset. Side padding moves the edges away.
- **Not compared with another code:** pseudo-acoustic VTI and TTI, zero-offset sections, ray and eikonal methods, ray-based shot gathers, and prestack gathers. They have exact or internal checks only. Prestack PP times in a marine model agree with the elastic solver here within 2.5 ms at offsets of 200, 700 and 1200 m (`tests/prestack.mjs`).
- **3D wave equation:** one acoustic shot is compared with Devito above. 3D elastic waves, anisotropy, absorption and the free surface are compared with exact solutions (direct wave, ghost, reflection, anisotropic travel times, absorption) in `tests/wave-volume*.mjs`, but not with another code in 3D.

## Repeat the comparison

The reference seismograms are stored in `validation/reference`, so the comparison needs only Node:

    node validation/compare.mjs

To regenerate the references, build SPECFEM2D and install Devito, then run:

    python validation/specfem.py SPECFEM2D_FOLDER WORK_FOLDER land
    python validation/devito_marmousi2.py elastic

For the 3D shot, run:

    node validation/volume.mjs OUT.json
    python validation/devito_volume.py OUT.json 8

For the equation engine:

    node validation/equations.mjs OUT.json 10
    python validation/devito_equations.py OUT.json density 10

The other cases are `elastic` and `tti`. Replace `land` with `marine`, `vti`, `tti` or `attenuation`, and `elastic` with `acoustic`. Case definitions are in `validation/cases.json` and `validation/marmousi2.json`. `tests/wave-validation.mjs` repeats the default-grid comparisons on every release, with elastic Marmousi2 on the 5 m grid.

## Fractured rock

`tests/fractures.mjs` compares the reflection from rock with vertical fractures with three references.

| Check | Limit |
|---|---|
| Without fractures: exact isotropic coefficients at 0–42° | 10⁻⁹ |
| Weak fractures: gradient with azimuth after Rüger (1997) | 1 % |
| Phase speeds with flat beds: Thomsen's exact formula | 0.01 m/s |
| Reflection time of one flat layer: hyperbola | 10⁻⁷ s |

All four passed.

## Full-waveform inversion

`tests/wave-recover.mjs` checks the search for the velocity.

| Check | Result | Limit |
|---|---|---|
| Gradient against differences of the misfit | 0.008 % | 0.1 % |
| Echo of the border, waves at 1500, 2500 and 4000 m/s | 0.5, 2.9 and 5.5 % | 3, 5 and 12 % |
| Image of a fast bed from 700 to 950 m, migrated with the velocity above it: depth of its top | 696 m | 15 m |
| Part of the Marmousi-inspired model, 6 shots, bands up to 4 Hz: velocity error | from 12.7 to 8.5 % | falls by a fifth |

The records come from the same wave equation that reads them. This checks the method, not how it does on field data.
