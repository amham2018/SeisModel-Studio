# Wave-equation modelling

Open **Waves → Wave equation** after generating a model. The simulation uses the current earth model on one inline.

Shot gathers are **acoustic** or **elastic**. VTI and TTI models use an anisotropic solver, which takes about twice as long per step on a finer grid. See [VTI and TTI models](anisotropy.md).

## Experiments

| Experiment | What it gives | What it leaves out |
|---|---|---|
| Shot gathers | Pressure at every bin for each source, with direct waves, refractions, diffractions and internal multiples. A free surface adds ghosts and surface multiples. | Out-of-plane energy. Acoustic runs also leave out shear waves and attenuation |
| Ray-based shot gathers | Direct waves, reflections, diffractions and surface ghosts from ray tracing. Elastic runs add P to S conversions. | Multiples, head waves, surface waves, attenuation and out-of-plane energy |
| Zero-offset section | An unmigrated stack-like section from one simulation. Compare it with the migrated convolution or ray section. | The above, plus multiples, transmission loss, offset effects and vertical fault-plane reflections |

Effects & correction settings do not apply. Ghosts come from the source and receiver depths.

## Layouts

| Layout | Receivers |
|---|---|
| Fixed receivers at every bin | The same for every shot |
| Moving spread | Follow each shot, behind it, ahead of it or on both sides. Channels beyond the model are left out |
| Ocean-bottom nodes or cable | On the seabed at any spacing |
| Table or SPS files | Any positions, depths and live receivers per shot |

**Largest offset** drops receivers farther from the shot. **View** switches between common-shot and common-receiver gathers. Unevenly spaced traces are drawn as one column each.

A table has one line per point:

    S, 250.5, 6, 1-48
    S, 300, 6, 1-20+30-48
    R, 100, 12
    R, 412.5, seabed

These are X and depth in metres. The last value of a shot lists its live receivers, numbered in the order of the R lines. Leave it out to use them all. Choosing the table fills it with the current layout.

**SPS.** Open the source, receiver and optional relation files together, in version 2.1 or 001. Points inside the survey keep their coordinates and move onto the inline. If the coordinates belong elsewhere, the line is centred on the model at its true distances. A receiver with a water depth and no burial depth goes on the seabed. The status line lists every change. The 001 relation format has not been tested with a file from another program.

**Seabed receivers.** Acoustic runs record pressure in the water. Elastic runs take pressure from the last node in the water and velocity from the first node in the rock. On a sloping seabed, elastic receivers move to the nearest column of nodes, by less than one cell.

Up to 200 shots and 5000 receiver positions.

## Ray-based shot gathers

Each shot and receiver sends out a fan of rays through a lightly smoothed velocity model. The fans give all arrivals at every interface with their times, spreading and caustics. A Kirchhoff sum over the unsmoothed interfaces then adds plane-wave reflection coefficients, so dips, faults, diffractions, bow ties and phase changes beyond the critical angle are included. Elastic runs give pressure, vertical and horizontal velocity, with the response of the seabed or land surface.

Use it to see primaries and conversions without multiples, or to separate them from the full record. It is not always quicker: one shot on a model with many layers can take longer than the acoustic wave equation. It gains when there are many shots and few receivers, long lines or high frequencies.

`node tests/wave-rays.mjs` compares it with the wave-equation solvers at 12 Hz. Values are the largest RMS misfit of the reflections.

| Case | Pressure | Vertical | Horizontal |
|---|---|---|---|
| Flat reflector, offsets to 700 m, 500 m above it | 11.7% | | |
| Dipping reflector, elastic, with conversions | 6.2% | 11.5% | 13.7% |
| Syncline with crossing rays | 7.4% | | |
| Seabed receivers, elastic, with conversions | 18.0% | 15.9% | 32.2% |

### VTI and TTI models

Rays follow the group velocity in the smoothed model and then the exact slowness curve of every layer. The sum of the slownesses of both legs still gives the reflecting direction, so the Kirchhoff sum keeps its form. Coefficients solve the full plane-wave problem for tilted rock, with P and S waves that are not polarized along or across the ray. Acoustic gathers use the same relation as the acoustic wave equation for anisotropic models.

`node tests/wave-rays-anisotropy.mjs` compares the reflection from below an anisotropic layer (epsilon 0.2, delta 0.08) with the elastic wave equation, for offsets of 100 to 700 m. Horizontal motion counts from 300 m. The last column is the pressure misfit when anisotropy is left out.

| Case | Pressure | Vertical | Horizontal | Ignored |
|---|---|---|---|---|
| VTI layer | 12% | 12% | 13% | 65% |
| TTI layer, dip 25° | 24% | 23% | 44% | 155% |
| TTI layer, dip 20°, above a dipping reflector | 11% | 12% | 29% | 84% |
| TTI rock below the reflector only | 15% | 20% | 17% | 19% |

- **An explosion inside anisotropic rock also makes S waves.** Rays start with P only, so reflections of those S waves are missing. In water or isotropic rock there are none.
- **P waves partly turn into S on their way through tilted layers.** This is left out and matters most for horizontal motion near the shot.
- S wavefronts fold where epsilon exceeds delta by much. Their amplitudes are least accurate there.

Known weaknesses:

- **Near and beyond the critical angle**, misfits of 15–60% are common, and seabed direct waves can be too weak by half.
- **Behind faults**, where rays cross a block close to its critical angle, reflections were off by 20–50% or more.
- **Strong layering.** The wave equation adds internal multiples that rays leave out. On the default model with 52 interfaces, the shallow part of short-offset traces correlates at about 0.95, and the deeper part does not match.
- **Shear waves near a land surface** use the surface response only within a tenth of a wavelength of it. Deeper buried receivers miss the S wave reflected from the surface.
- **Shallow land charges.** The S wave made at the free surface above a buried charge is left out. At 200 m offset, vertical reflections correlate at 0.95–0.97 and horizontal ones at 0.65–0.71. With a deep source both reach 0.97 or better.
- Reflectors within a few tens of metres of a receiver can be too weak.

## Elastic shot gathers

Set **Waves** to **Elastic** for P and S waves, conversions, surface waves and water layers in isotropic, VTI or TTI models.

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
- **Source and receiver depths** move to the nearest grid node. X positions are exact. The plan line shows the values used. With a free surface the shallowest node is one cell deep, because pressure is zero at the surface.
- **Time zero** is the peak of the wavelet, so arrivals match geometric travel times.

## Method

First-order pressure and velocity equations on a staggered grid, eighth order in space and second order in time, with split-field perfectly matched layers. Each cell uses the harmonic mean of bulk modulus and the mean density of four depth samples. The known time-stepping dispersion is removed from recorded traces, but not from the wavefield animation. Reflectivity for the zero-offset section is the vertical impedance contrast, propagated at half velocity with constant impedance.

The elastic solver uses velocity and stress on the standard staggered grid with the same orders. Thin layers are averaged after Backus (1962). The free surface uses fourth-order one-sided differences after Kristek and others (2002). Convolutional absorbing layers include light extra damping at the sides, which keeps very soft surface layers stable. If energy rises after the source has stopped, the run repeats with stronger edge layers, and the status line says so. The strongest setting reflects some energy from the edges.

For TTI, the coupling between normal and shear stress uses paired half-cell interpolation that conserves energy, and thin layers use the tilted form of the average after Schoenberg and Muir (1989). The symmetry axis turns upright close to the absorbing layers. Attenuation uses three relaxation mechanisms fitted to constant Q from 0.15 to 2.6 times the peak frequency. Q stays within 5% of its value for Q of 50 or more, and within 8% for Q of 15.

See [validation](../VALIDATION.md) for comparisons with SPECFEM2D and Devito. `node tests/wave-model.mjs` compares results with exact 2D solutions at five points per shortest wavelength:

| Check | RMS misfit |
|---|---|
| Direct wave, amplitude and time | 0.3% |
| Free-surface ghost | 0.3% |
| Reflection from a density contrast | 2.8% |
| Zero-offset flat reflector | 0.5% |

These cover simple media. Amplitudes are relative pressure for a line source, so geometric spreading is two-dimensional and differs from a 3D point source. The next section removes that difference.

## Point source from 2D runs

**Spreading → 3D, point source** is offered for acoustic and elastic shot gathers, in isotropic and anisotropic models. The section continues unchanged across the line. The source is a point and the receivers lie on the line, so amplitudes, wave shapes, multiples and ghosts are those of a 3D shot.

The 3D pressure on the line is an integral of 2D pressures over the wavenumber *k* across the line:

    p3D(ω) = 1/π ∫ p2D(ω, k) dk,   k from 0 to ∞

where *k* adds the term *k²p* to the 2D wave equation. The integrand oscillates, so summing it directly takes a hundred or more runs. With time dependence *exp(iωt)*, the 2D pressure is regular for *k²* between the positive real axis and the positive imaginary axis, so the path can turn to *k² = iωβ* with real *β*. The added term becomes *β ∂p/∂t*, a fade of the pressure at the rate *βv²*, which any time-stepping solver can apply:

    p3D(ω) = √(iω)/π ∫ p2D(ω, β) du,   β = u²

Along a path of travel time *t* the integrand now falls smoothly, close to *exp(−βv²t/2)*. A few values of *β* are enough, with weights fitted by least squares over all times and velocities of the run. The app takes the fewest that fit within 0.3%, from 5 to 12. The factor √(iω) is a half derivative of the source wavelet, so every run of a shot uses the same source.

`node tests/wave-point.mjs` checks the result:

| Check | RMS misfit |
|---|---|
| Uniform medium against the exact 3D wave, 50 to 2400 m from the shot, 7 runs | 0.8 to 1.1% |
| Water, layers with a dome and a free surface, against the 3D engine, 5 runs | 0.5% |

The picture in the README uses a larger dome with 6 runs. The misfit is 0.3%. A line source misses by 73% after the best single gain, and by 6.7% after the usual correction with a half derivative and the square root of time. On one processor core the 3D grid took about 6 s and the 2D runs 0.4 s. The 3D grid needs 86 times more cells.

### Elastic waves

The elastic equations contain *k* both squared and to the first power. Write the velocity across the line as *v_y = −k·w* and the two shear stresses across it as *σ_xy = −k·a* and *σ_yz = −k·b*. Then only *k²* is left, and it becomes *β ∂/∂t* as above:

    ρ ∂t w  = ∂x a + ∂z b + σ_yy
    ρ ∂t vx = ∂x σ_xx + ∂z σ_xz − βμ (∂x w + vx)
    ρ ∂t vz = ∂x σ_xz + ∂z σ_zz − βμ (∂z w + vz)
    ∂t a = μ (∂x w + vx),   ∂t b = μ (∂z w + vz)

The normal stresses take the strain rate *−β ∂t w* across the line. At a free surface *b* is zero. The explosion acts on all three normal stresses, and pressure is minus their mean. A vertical force is a point force in newtons, instead of newtons per metre along the line. Velocities close to the shot depend on short travel times, so the weights cover a wider range and a shot takes 5 to 14 runs.

`node tests/wave-point-elastic.mjs` and `node tests/wave-volume-elastic-layers.mjs` check the result:

| Check | RMS misfit |
|---|---|
| Explosion in uniform rock against the exact solution, 400 and 1100 m away | 0.2 to 0.6% |
| The same, 100 m away | 0.9% pressure, 1.9% velocity |
| Vertical force in uniform rock against the exact solution of Stokes | 0.5 to 0.9% |
| Force on layered land with a free surface, against the 3D elastic engine on the same grid, 7 runs | 0.3% |
| Explosion in water over layered rock, receivers above the seabed, the same comparison | 0.6 to 1.5% |

A source or receiver within a cell or two of the surface or the seabed depends on the grid spacing, in 2D as in 3D. On different grids the seabed records differ by about 4 to 8%.

Rock that changes strongly from cell to cell can couple waves in the section to waves across it, and ripples between grid nodes then grow in some of the runs. Such a run is repeated with a filter on the ripples, on the CPU. In a test model it changed the records by 0.5%.

### VTI and TTI models

The symmetry axis lies in the section, so the direction across the line is always in the isotropic plane of the rock.

- **Acoustic**: the term fades the stress across the axis at the rate *βv²(1+2ε)* and feeds *√(1+2δ)/(1+2ε)* of the change to the stress along it.
- **Elastic**: the stiffnesses *c12*, *c23* and *c25* tie the stress across the section to strain in it. They need Thomsen's *γ*, which the earth models do not have. It is taken as 0. In VTI layers an explosion or a vertical force makes no horizontally polarized shear waves on the line, so *γ* plays no part. In TTI models or across lateral changes it can have a small effect.

The method needs waves that spread outwards across the line in every direction. Where *δ* is well above *ε*, shear wave fronts can fold and this fails. The window then asks for 2D spreading.

`node tests/wave-point-anisotropic.mjs` compares uniform rock with the sum of all its 3D plane waves:

| Check | RMS misfit |
|---|---|
| Acoustic, elliptical and VTI | 0.2 to 0.3% |
| Acoustic, axis at 30° | 0.4 to 1.2% |
| Elastic VTI and TTI at 35°, vertical force | 0.2 to 0.6% |
| Elastic VTI and TTI at 35°, explosion | 0.6 to 2.9% |

The acoustic check of TTI ends before the slow artefact of these equations arrives. It is present in line source runs as well.

### Attenuation

With attenuation every stress change has a part that acts at once and a part that comes from earlier strain. The stresses across the section get the same three relaxation mechanisms as those in it. The first part joins the implicit fade and the second is known before the step, so no smaller time step is needed.

`node tests/wave-point-attenuation.mjs` compares uniform rock with exact 3D waves, and flat layers with line source records. Such records add up those of point sources along the line, so an inverse Abel transform over distance gives the point source back:

| Check | RMS misfit |
|---|---|
| Qp 30 and Qs 20, isotropic, 250 to 1000 m away | 0.2 to 0.7% |
| Q 20, VTI and TTI, vertical force | 0.2 to 0.8% |
| Q 20, VTI and TTI, explosion | 0.5 to 3.7% |
| Force on flat lossy layers, isotropic and VTI, against the inverse Abel transform of line source records | 0.1 to 0.5% |

Without attenuation in the exact solution the isotropic records differ by 24% for the explosion and 96% for the force.

Receivers off the line are not covered. The 3D window runs acoustic and elastic waves on a full grid.

Integrating 2D runs over *k* is known as 2.5D modelling, for example Song and Williamson (1995, Geophysics 60, 784–795). A related [damping method](https://academic.oup.com/gji/article/133/1/111/590457) (Geophysical Journal International 133, 111) damps time in the frequency domain and still sums over *k*. Here the fade takes the place of *k²*, and the runs are ordinary 2D runs in time.

## Migration of the gathers sorted from shots

**Waves → Prestack line, 3D** can migrate the gathers it sorts from ray-traced or wave-equation shots. The image of one offset 2h at the point x is a sum over the midpoints m:

I(x) = Σ B(x, m) · D½u(m, Tₛ + Tᵣ) · Δm,  B = [cos βₛ √(σᵣ/σₛ) + cos βᵣ √(σₛ/σᵣ)] / (V₀ √2π)

- Tₛ and Tᵣ are the first-arrival times from the source and to the receiver, from the eikonal equation in the smoothed model. σ is the spreading of the rays and β their angle at the surface. D½ is half a derivative in time.
- With these weights a reflector has the amplitude of its reflection coefficient at the incidence angle of that offset. The angle comes from a second sum, weighted with sin² of half the angle between the two rays, and refers to the rock above the reflector.
- The image is written in vertical two-way time of the migration velocity. Level beds stay at their time, and a wrong velocity bends the gathers.
- Steep parts of the operator read data with a lower high cut, so that a coarse midpoint interval Δm does not alias. The limit is 0.7 / (Δm · |dT/dm|).

| Check (`node tests/shot-migration.mjs`), incidence up to 36° | Time | Amplitude | Angle |
|---|---|---|---|
| Level beds, elastic rays | 0.4 ms | 1.6% | 0.2° |
| Beds dipping up to 12°, acoustic rays | 0.5 ms | 0.6% | 1.1° |
| Beds dipping up to 12°, acoustic wave equation | 0.7 ms | 8.3% | 1.1° |
| Level beds, VTI rays | 1.7 ms | 2.8% | 0.3° |

Limits:

- The migration is two-dimensional, along the inline of the shots.
- It uses first arrivals. Below strong lenses and salt, where later arrivals carry the energy, the image is incomplete.
- Multiples, ghosts and refractions stay in the data and are migrated as if they were primaries.
- Near the ends of the line the far offsets lack traces and fade, so gradients there are not reliable.
- In VTI and TTI rock the times are anisotropic, while the weights are those of isotropic rock.

### Velocity analysis

A wrong migration velocity Vₘ leaves the residual moveout t² = t₀² + x² (1/V² − 1/Vₘ²) in a gather. The semblance (Σa)² / (N Σa²) along these curves is highest at the velocity V that flattens the gather. Unmigrated gathers use t² = t₀² + x²/V².

1. Every migrated gather is scanned from 78 to 128% of Vₘ. Peaks of energy times semblance become picks, weighted by their sharpness. Side lobes and picks more than 6% from their neighbours are left out.
2. The picks are smoothed over 0.2 s and 300 m, or three midpoints if that is more.
3. Dix's formula turns the new RMS velocity into interval velocities, which change by a quarter at most in one update.
4. The same shots are migrated with the new velocity.

`node tests/velocity-analysis.mjs` migrates a dome at 92% of its velocity. The mean velocity starts 9.3% below that of the model and ends 1.5% above it after one update, and the picks drop from 12% to 0.9% off.

The method assumes level beds below each midpoint. Curved and dipping beds shift the picks by a few percent, so further updates may be needed. It needs offsets about as large as the depth, and at least three traces that are not muted. Picks above the first and below the last reflection are held constant.

## Limits

VTI and TTI runs use at least six points per shortest wavelength. Up to 6 million cells and 60 billion cell updates per run. The time estimate improves after the first run. Closing the panel keeps a run going. The wavefield animation is stored for the first shot only. Results stay in memory until the next run or reload, so export what you need.

The compiled kernel is generated from `src/wave-kernel.c` with `node scripts/build-wave-kernel.mjs`, which requires clang and wasm-ld. Browsers without WebAssembly vector support use slower JavaScript loops.

## 3D wave equation

**3D wave equation** solves the variable-density acoustic equations for pressure and particle velocity in three dimensions. The scheme is staggered, eighth order in space and second order in time. The known time dispersion is removed from the record. Convolutional absorbing layers of ten nodes surround the model. The top is a free surface or absorbing.

The model is cut into slabs along X, one per processor core. Each slab trades four planes with its neighbours twice per step, so the result does not depend on the number of cores.

- **3D shot**: a point source with a Ricker wavelet that peaks at time zero. Pressure in a uniform medium is *w(t − r/v) / (4πr)*.
- **Zero-offset volume**: reflectors radiate at time zero in a medium of half velocity and constant impedance. The result is an unmigrated 3D stack with primaries and diffractions. It has no multiples, and amplitudes are those of vertical incidence.
- A 2D model continues unchanged across the line, over the width you choose.
- Sources and receivers move to the nearest grid node.
- **Several shots** lie on a regular grid around the shot position, up to 400 per run. Every shot is computed on its own. The movie follows the one in the middle.
- **Largest offset** drops receivers farther from a shot. **Fold** counts midpoints in bins of half the trace spacing.
- In a file with several shots, bytes 189 and 193 hold the midpoint bin along Y and X. With one shot they hold the receiver line and station.

| Accuracy | Points per shortest wavelength |
|---|---|
| Fast | 3.3 |
| Balanced | 4.2 |
| Accurate | 5.2 |

`node tests/wave-volume.mjs` compares the solver with exact solutions. `node tests/wave-volume-shots.mjs` checks several shots:

| Check | RMS misfit |
|---|---|
| Direct wave in three directions, Balanced / Fast | 0.6% / up to 1.8% |
| Free-surface ghost | 0.6% |
| Reflection from a density contrast, Accurate, zero offset / oblique | 3.3% / 2.7% |
| The same reflection at zero offset, Balanced / Fast | 4.8% / 7.7% |
| Zero-offset volume over a flat reflector, Fast | 3.9% |
| Largest echo from the absorbing edges | 0.01% of the direct wave |
| Three slabs against one | Below 0.0001% |
| Source and receiver swapped, layered dome | 0.0002% |

### 3D image from the shots

**Image the shots** runs reverse time migration on the recorded shots. The source wave of each shot travels through a smoothed velocity model, and every node keeps its strongest pressure and the time of it. The records then run backwards, and each node is read at that time. The image is the sum over all shots divided by the source energy, so it approximates reflectivity at the angles that were recorded.

- The direct wave is muted. The free-surface ghosts of source and receiver are removed for vertical paths.
- Surface multiples stay in the data and appear as extra layers. Run the shots without the free surface for a clean image.
- Sparse shots leave arcs above the first few hundred metres, where the mute removes most of the data.
- The SEG-Y volume stores the depth interval in metres × 1000 in the sample interval field.

| Check (`node tests/volume-imaging.mjs`, one shot, uniform velocity) | Result |
|---|---|
| Depth of a flat reflector | Within one cell |
| Strength of a flat reflector of 0.200, without / with free surface | 0.19 to 0.21 / 0.14 to 0.16 |
| Position of a point diffractor, 12 Hz | Within 30 m |

### GPU

**Run on: Automatic** uses WebGPU when the browser offers a hardware adapter, and the CPU otherwise. Both engines share the grid, stencils, absorbing edges and imaging. `node tests/wave-volume-gpu.mjs` finds records and images equal within 0.0001% and movie frames within 0.002%. These checks use a software adapter. Speed on graphics cards has not been measured, and the first time estimate is a guess that the first run corrects.

The 2D solvers for acoustic, VTI, TTI and elastic waves run on the GPU too, up to 64 shots at a time, and so does reverse time migration of zero-offset sections. The CPU solver prepares the medium, edges, source and receivers for both engines. `node tests/wave-gpu.mjs` finds records equal within 0.001% in all of these media, with and without a free surface. Elastic runs keep the energy check: a shot that becomes unstable runs again with firmer edges. Ray-based gathers, one-way and Kirchhoff methods stay on the CPU.

### 3D elastic waves

**Image of elastic shots.** In the Windows program, **Image the shots** also takes elastic shots, and gives two images. Under **View**, choose *3D image* or *3D image from converted S waves*. Receivers in rock put back the motion that they recorded, along all three axes. Receivers in water put back the pressure. The first image takes the pressure of the returning waves at the moment when the wave of the source is strongest. The second takes their rotation, with the sign turned for the direction of the source, so that both sides of a shot add up. Both are divided by the light of the source. A positive value means harder rock below. Straight below a shot nothing is converted, so the second image needs offsets. The rock for the imaging is smoothed below the seabed, and the water stays as it is.

`node tests/native-image.mjs` images one flat reflector in harder, softer and tilted rock: both images put it within 1.6 grid points of its depth, with the right sign. In water the elastic image equals the acoustic one (correlation 1.0000, strength 1.000). Free-surface echoes in the records are treated as in acoustic imaging, and what the coarse spread of a single shot does not light stays weak.

The Windows program also runs them on the processor, on all cores and with all free memory. `node tests/native-elastic.mjs` compares that engine with the one below: records of every rock differ by less than one part in 100,000.

**Waves: Elastic** solves for velocity and stress on the standard staggered grid, eighth order in space and second in time. Layers inside a cell are averaged after Backus (1962), so a seabed keeps its depth, and water carries no shear. The free surface uses the one-sided differences of Kristek et al. (2002), as in 2D. The slowest S wave sets the grid, so elastic runs need lower frequencies or smaller areas than acoustic ones. A vertical force has a 1 N Ricker pulse, positive down. Vertical velocity is positive down.

If the energy grows after the source has stopped, the shot runs again with firmer edges, as in 2D.

| Check (`node tests/wave-volume-elastic.mjs` and `wave-volume-elastic-layers.mjs`) | Difference |
|---|---|
| Water, pressure against the acoustic 3D engine | Below 1% |
| Solid, three components of a force against the exact solution (Stokes, 1849) | Below 1% |
| Solid, false S-wave motion from an explosion | Below 1% |
| Layers with a free surface or seabed, records summed across the line against the 2D elastic engine | 4 to 6% |

In the last check the two grids differ. At a seabed the 2D engine changes by 3 to 5% between the same two spacings. A flat seabed is placed between two grid levels. A sloping one crosses them, so choose **Accurate** where shallow-water records matter. These checks use a software adapter, and speed on graphics cards has not been measured.

### 3D waves in VTI and TTI rock

Acoustic runs use two coupled stresses, across and along the symmetry axis, in an energy-stable form as in the 2D solver (Duveneck and Bakker, 2011). VTI keeps the staggered grid. TTI adds terms along the tilted axis with centred differences and eighth-order averages between nodes. With **Normal to bedding** the axis follows dips along X and Y. A constant tilt, or imported dip files, tilt it within the inline.

- The axis turns upright outside the model, ahead of the absorbing nodes. Rock within 15 nodes of a source is elliptical, and epsilon is raised to delta where it is lower. The status line tells how many cells that changed.
- These equations also carry a false, slow shear wave where epsilon exceeds delta. Every fourth step damps the rotation of momentum, which weakens it and leaves P waves almost unchanged.
- The image uses the anisotropy of the model, smoothed like the velocity.
- Elastic runs take VTI models. Layers inside a cell are averaged after Backus (1962), and gamma is taken equal to epsilon.

| Check (`node tests/wave-volume-anisotropic.mjs`, `wave-volume-anisotropic-gpu.mjs` and `wave-volume-elastic-vti.mjs`) | Difference |
|---|---|
| Uniform elliptical rock with an upright, tilted or level axis, against the exact solution | 0.3 to 0.6% |
| Epsilon 0.2, delta 0.05, axis tilted by 37° against the turned VTI record | 2.0% |
| Late energy in uniform rock with epsilon 0.2 and delta 0.08, of the largest amplitude | Up to 0.2% |
| Vertical time of a flat reflector, VTI / TTI | 0.1% |
| Three slabs against one | Below 0.0001% |
| GPU against CPU: records, images / movie frames | Below 0.0002% / 0.0005% |
| Elastic, VTI layers with a free surface, against point sources from the 2D engine | 0.2% |

Duveneck, E., and Bakker, P. M., 2011, Stable P-wave modeling for reverse-time migration in tilted TI media: Geophysics, 76, S65–S75.

### Attenuation in 3D

**Attenuation** uses the three relaxation mechanisms of the 2D elastic solver, which keep Q nearly constant from 0.15 to 2.6 times the peak frequency. Velocities belong to the peak frequency. **Same Q everywhere** takes Qp, and Qs for elastic waves. **From P velocity** uses Qp = 14 Vp^2.2 with Vp in km/s, and half of it for Qs. Water has no loss, and bodies keep their own Qp.

- In acoustic VTI and TTI rock, Q is the same in all directions.
- In elastic rock pure shear carries Qs and the rest Qp. Qs is raised where the loss of some strain would turn negative.
- The image uses the velocity without attenuation, so it does not restore lost energy.
- Runs need more memory and take up to about twice as long on the CPU. The largest grid on a GPU is smaller, most of all for elastic waves.

| Check (`node tests/wave-volume-attenuation.mjs`, `wave-volume-attenuation-gpu.mjs` and `wave-volume-attenuation-elastic.mjs`) | Difference |
|---|---|
| Q 20 against exact waves with amplitude: uniform and elliptical VTI rock / TTI rock | 0.5% / 1.8% |
| Loss of a zero-offset reflection at 6 to 20 Hz | 1.2% |
| Three slabs against one | Below 0.0001% |
| GPU against CPU, isotropic, VTI and TTI | Below 0.0001% |
| Elastic solid with Qp 30 and Qs 15, force and explosion, against exact waves | 1.2% |
| Lossy layers with a free surface, isotropic and VTI, against point sources from the 2D engine | 0.5% |

### Tilted rock in 3D elastic waves

The axis of every node turns its stiffness. Strains of different kinds sit at different places of the staggered grid. They meet at the nodes through fourth-order averages, and their coupling is held back where the shear stiffness drops, so no strain can store negative energy. Water takes no part. *Gamma* is taken equal to *epsilon*, and thin layers are averaged across their own bedding. A run takes about twice as long as in VTI rock and needs more memory.

| Check (`node tests/wave-volume-elastic-tti.mjs`, with `-layers` and `-loss`) | Difference |
|---|---|
| No tilt, against the upright solver | Below 0.001% |
| Axis along X or Y, against the upright solver with its axes exchanged, Fast grid | 0.3 to 4% |
| Tilt of 34° turned by 53° in azimuth | 0.6% |
| Random blocks with random axes and water, 2 s record | Energy dies out |
| Layers, free surface, axis tilted by 23°, against point sources from the 2D engine, with and without attenuation | 2.5% |

Outside the model the axis turns upright over a few extra cells. An axis that lies flat sends back a weak reflection from there, so keep the edges of the model away from the receivers.

### Limits of 3D

Elastic waves need the GPU, up to 40 million cells and 4 trillion updates. The rest of this section is about acoustic waves. On the CPU up to 40 million cells and 600 billion cell updates. On the GPU up to 100 million cells, as far as its largest buffer allows (40% of that number in anisotropic rock), and 20 trillion updates. Energy at 2.5 times the peak frequency sets the grid, so twice the frequency takes about sixteen times as long. The browser needs WebAssembly vector support. The kernel is generated from `src/volume-kernel.c` with `node scripts/build-wave-kernel.mjs`.
