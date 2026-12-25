# Wave-equation modelling

Open **Modeling → Wave equation** after generating a model. The simulation uses the current earth model on one inline.

Shot gathers are **acoustic** or **elastic**. VTI and TTI models use an anisotropic solver, which takes about twice as long per step on a finer grid. See [VTI and TTI models](ANISOTROPY.md).

## Experiments

| Experiment | What it gives | What it leaves out |
|---|---|---|
| Shot gathers | Pressure at every bin for each source, with direct waves, refractions, diffractions and internal multiples. A free surface adds ghosts and surface multiples. | Out-of-plane energy. Acoustic runs also leave out shear waves and attenuation |
| Zero-offset section | An unmigrated stack-like section from one simulation. Compare it with the migrated convolution or ray section. | The above, plus multiples, transmission loss, offset effects and vertical fault-plane reflections |

Effects & correction settings do not apply. Ghosts come from the source and receiver depths.

## Elastic shot gathers

Choose **Waves → Elastic** for P and S waves, conversions, surface waves and water layers in isotropic, VTI or TTI models.

- **Source** is an explosion, which also represents an air gun, or a vertical force such as a vibrator. A force at zero depth pushes on the surface.
- **Component** selects pressure, vertical velocity (positive down) or horizontal velocity (positive with X) for display and export. SEG-Y trace codes are 11, 12 and 14. One run holds all three. Pressure in rock is the mean normal stress in the plane.
- **S-wave velocity** comes from the earth model. For velocity grids without Vs, cells between 1470 and 1530 m/s count as water and others use the Vp/Vs ratio.
- **Grid and time.** The slowest S wave sets the grid, so soft sediments make runs much longer. Spacing gives at least five points for the shortest wavelength.
- **Seabed.** The vertical spacing shrinks slightly so that a flat seabed keeps its exact depth. A sloping or irregular seabed is approximated within one cell, which is less accurate.
- **Attenuation** is off by default. Set one Qp and Qs for all rock, or derive them from P velocity: Qp = 14 Vp^2.2 with Vp in km/s, at least 10, and Qs is half of Qp. This is a rule of thumb, so use measured values where you have them. A body with its own Qp uses it, with Qs at half. Water has no loss. Model velocities apply at the peak frequency, and higher frequencies travel slightly faster.
- **Run time.** TTI or attenuation takes about three times as long as a plain elastic run, and both together about six times.

## Settings

- **Peak frequency** sets the Ricker wavelet and the grid. The spacing gives about 4.5 points or more for the shortest wavelength at 2.5 times the peak frequency. Doubling the frequency takes about eight times longer.
- **Side padding** extends the edge columns so that energy leaving the survey can return. Absorbing layers surround the padded model.
- **Source and receiver depths** move to the nearest grid node. The plan line shows the values used. With a free surface the shallowest node is one cell deep, because pressure is zero at the surface.
- **Time zero** is the peak of the wavelet, so arrivals match geometric travel times.

## Method

First-order pressure and velocity equations on a staggered grid, eighth order in space and second order in time, with split-field perfectly matched layers. Each cell uses the harmonic mean of bulk modulus and the mean density of four depth samples. The known time-stepping dispersion is removed from recorded traces, but not from the wavefield animation. Reflectivity for the zero-offset section is the vertical impedance contrast, propagated at half velocity with constant impedance.

The elastic solver uses velocity and stress on the standard staggered grid with the same orders. Thin layers are averaged after Backus (1962). The free surface uses fourth-order one-sided differences after Kristek and others (2002). Convolutional absorbing layers include light extra damping at the sides, which keeps very soft surface layers stable. If energy rises after the source has stopped, the run repeats with stronger edge layers, and the status line says so. The strongest setting reflects some energy from the edges.

For TTI, the coupling between normal and shear stress uses paired half-cell interpolation that conserves energy, and thin layers use the tilted form of the average after Schoenberg and Muir (1989). The symmetry axis turns upright close to the absorbing layers. Attenuation uses three relaxation mechanisms fitted to constant Q from 0.15 to 2.6 times the peak frequency. Q stays within 5% of its value for Q of 50 or more, and within 8% for Q of 15.

See [validation](VALIDATION.md) for comparisons with SPECFEM2D and Devito. `node tests/wave-model.mjs` compares results with exact 2D solutions at five points per shortest wavelength:

| Check | RMS misfit |
|---|---|
| Direct wave, amplitude and time | 0.3% |
| Free-surface ghost | 0.3% |
| Reflection from a density contrast | 2.8% |
| Zero-offset flat reflector | 0.5% |

These cover simple media. Amplitudes are relative pressure for a line source, so geometric spreading is two-dimensional and differs from a 3D point source.

## Limits

VTI and TTI runs use at least six points per shortest wavelength. Up to 6 million cells and 60 billion cell updates per run. The time estimate improves after the first run. Closing the panel keeps a run going. The wavefield animation is stored for the first shot only. Results stay in memory until the next run or reload, so export what you need.

The compiled kernel is generated from `src/wave-kernel.c` with `node scripts/build-wave-kernel.mjs`, which requires clang and wasm-ld. Browsers without WebAssembly vector support use slower JavaScript loops.
