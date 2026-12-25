# Wave-equation modelling

Open **Modeling → Wave equation** after generating a model. The simulation uses the current earth model on one inline.

VTI and TTI models use an anisotropic solver, which takes about twice as long per step on a finer grid. See [VTI and TTI models](ANISOTROPY.md).

## Experiments

| Experiment | What it gives | What it leaves out |
|---|---|---|
| Shot gathers | Pressure at every bin for each source, with direct waves, refractions, diffractions and internal multiples. A free surface adds ghosts and surface multiples. | Shear waves, attenuation, out-of-plane energy |
| Zero-offset section | An unmigrated stack-like section from one simulation. Compare it with the migrated convolution or ray section. | The above, plus multiples, transmission loss, offset effects and vertical fault-plane reflections |

Effects & correction settings do not apply. Ghosts come from the source and receiver depths.

## Settings

- **Peak frequency** sets the Ricker wavelet and the grid. The spacing gives about 4.5 points or more for the shortest wavelength at 2.5 times the peak frequency. Doubling the frequency takes about eight times longer.
- **Side padding** extends the edge columns so that energy leaving the survey can return. Absorbing layers surround the padded model.
- **Source and receiver depths** move to the nearest grid node. The plan line shows the values used. With a free surface the shallowest node is one cell deep, because pressure is zero at the surface.
- **Time zero** is the peak of the wavelet, so arrivals match geometric travel times.

## Method

First-order pressure and velocity equations on a staggered grid, eighth order in space and second order in time, with split-field perfectly matched layers. Each cell uses the harmonic mean of bulk modulus and the mean density of four depth samples. The known time-stepping dispersion is removed from recorded traces, but not from the wavefield animation. Reflectivity for the zero-offset section is the vertical impedance contrast, propagated at half velocity with constant impedance.

`node tests/wave-model.mjs` compares results with exact 2D solutions at five points per shortest wavelength:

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
