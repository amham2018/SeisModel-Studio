# Forward modelling methods

**Method → Forward modelling method.** The input is the earth model of the current survey. No shot geometry or gathers are needed.

| Method | Output | Physics | Relative cost | Use it for |
|---|---|---|---|---|
| Conventional 1D convolution | Migrated, time or depth | Vertical traces, no lateral resolution limit | 1 | Quick checks, thin beds, flat geology. The default, unchanged |
| Full 1D reflectivity | Migrated positions, time or depth | Exact layered response of every trace: internal multiples, transmission losses, optional free surface | Low | Multiples, thin-layer tuning, well-tie studies |
| Elastic layered response | Migrated positions, time or depth | P and S waves in the layers of every trace at chosen angles: exact coefficients, conversions, transmission losses and internal multiples | Low to medium | AVO, far angles with multiples, converted-wave (PS) sections |
| Adaptive 2D/3D PSF | Migrated, time or depth | Local point response that follows velocity, dip limit, frequency and Q | Low | **Recommended** fast migrated section |
| Exploding reflector + migration | Time or depth migrated | Zero-offset modelling, then PSPI, phase-shift, Kirchhoff or reverse-time migration | Medium to high | Migration effects, aperture, salt flanks, reference images |
| Eikonal / zero-offset Kirchhoff | Unmigrated, time | First-arrival rays and single scattering | Medium | Diffractions and bow ties, ray-based studies |
| One-way wave equation | Unmigrated, time | Phase-shift extrapolation with lateral velocity | Low to medium | Unmigrated sections in complex overburden |
| Acoustic exploding reflector | Unmigrated, time | Full acoustic finite differences at half velocity | Highest | **Recommended** wave-equation reference |

A migrated section and an unmigrated section are different data. The section title, the project and the exported metadata name the type. Unmigrated methods switch the vertical domain to Time, because such a section has no depth axis.

The earlier ray, eikonal and Dijkstra methods remain. They compute angle stacks at migrated positions.

## Conventions

- Two-way time *t*, velocity *v*, depth *z*, frequency *f* in Hz, reflectivity *R*, wavelet *w* with spectrum *W*, dip *θ*.
- A flat interface at depth *z* gives *R·w(t − 2z/v)* in every method. This fixes amplitude, polarity and phase.
- *R* = (*Z₂ − Z₁*)/(*Z₂ + Z₁*). With **Constant** density, *Z* is velocity. Choose **Earth model** to include density.
- As in convolution, the seabed reflection is left out.
- Gridded models are interpolated along beds between survey bins. An interface lies on a grid sample, so its position is known to half a grid step.

## Full 1D reflectivity

Every trace is the normal-incidence response of the layers below it. For each frequency the upgoing response follows from the deepest interface to the surface:

*U = E² (r + U′) / (1 + r U′)*,  E² = exp(−iωτ)

with *τ* the two-way time of the layer and *U′* the response from below. This recursion holds all orders of internal multiples and all transmission losses. Frequencies are slightly complex, so late multiples do not wrap around.

- **Internal multiples: None** gives *U = E² (r + (1 − r²) U′)*, or without the loss factor.
- **Free-surface multiples** of strength *s* give *U / (1 + s U)*. **Seabed reflection** adds the seabed, which the other methods leave out. Use both for marine water-layer multiples.
- Q acts inside every layer, on primaries and multiples.
- Paths are vertical. There are no diffractions, and dipping beds sit at their true positions.
- The depth section is the time trace stretched with the true velocity, so multiples appear at false depths.

## Elastic layered response

Every trace is the plane-wave response of the layers below it, for P and vertically polarised S waves. The 2 × 2 reflection matrix **R** follows from the deepest interface to the surface:

***R** = r + t′ X t,  X = R′ (I − r′ R′)⁻¹,  R′ = E R₋ E*,  E = diag(exp(−iωη_P h), exp(−iωη_S h)),  η = √(1/v² − p²)

with *r, t* the exact displacement coefficients for waves from above and *r′, t′* for waves from below.

- **Section → Angle stack** sets the incidence angles. At every time the ray parameter is *p = sin θ / v*, with *v* the mean velocity over the 300 ms above. Each trace is modelled for 6, 10 or 16 values of *p* (Fast, Balanced, Accurate), flattened along the primary reflections and combined.
- Primaries sit at their zero-offset time or depth. Multiples and conversions keep their residual moveout, and the wavelet stretches with angle, as in processed gathers.
- **Converted wave (PS)** goes down as P and comes up as S. In water it is recorded on the seabed. The section can use P-wave time, to compare with PP, or converted-wave time.
- **Conversions on the way: Off** keeps P waves only, with the same coefficients.
- Angles fade out before the critical angle of the fastest layer above.
- For S waves, 1/Q is that of pure shear loss: *Q_S = 4/3 (V_S/V_P)² Q_P*.
- **Free-surface multiples** act on P waves. Layers are flat below each trace unless **Diffractions** is on.

Checks (`tests/elastic-layers.mjs`): the coefficients agree with a separate 4 × 4 solution and conserve energy to 1e-9 at 0 to 88°, including angles past the critical one. At vertical incidence the method equals full 1D reflectivity. Amplitudes of one bed at 10 to 40° are within 0.1 % of the exact coefficients.

### Diffractions in the elastic response

**Diffractions: On** takes the layered response, before the wavelet, as sources at true positions. One-way waves carry it to the surface with the vertical slowness of both legs, for offset ray parameter *p* and midpoint slowness *m = kₓ/f*:

*q(m) = √(1/v_P² − (p + m/2)²) + √(1/v² − (m/2 − p)²)*,  *v = v_P* for PP and *v_S* for PS

- *q(0)* is replaced by the vertical time, so flat beds stay at zero-offset time (or PS time). For PS, *q′(0)* is taken out, so events lie at their conversion points.
- Every sample keeps its own *p*. The angle range is covered by 2, 3 or 5 passes (Fast, Balanced, Accurate) and each sample is shared between the nearest two.
- **Unmigrated** shows diffractions, bow ties, focusing and shifted dips. It needs the time domain. **Migrated** sends the same section back down with the true velocity, in time or depth.
- 3D surveys are modelled inline by inline.
- The wavelet is applied to the recorded wave, so in P-wave time a PS section does not have the compressed wavelet of the flat response.
- In time sections, multiples are carried to 1.5 times the two-way time of the model.

Limits: multiples and conversions diffract with the velocity at the place where the layered response puts them. Reflection coefficients are those of the angle stack, not of the local dip. There are no turning waves and no diffractions that change wave type at the edge. For PS sections each velocity uses its mean Vp/Vs along the line.

Checks (`tests/elastic-diffractions.mjs`): the diffraction from the end of a bed is within about 5 ms of the exact double-square-root time out to 600 m, for PP at 0 and 30° and PS at 25°. At vertical incidence, primaries agree with the one-way method (misfit 0.04). Flat layers keep the amplitude of the layered response within 4 %. After migration the bed keeps its amplitude within 2 %.

## Angle stacks

Convolution, PSF and exploding reflector + migration can replace the normal-incidence coefficient of each interface with the mean Zoeppritz PP coefficient of five incidence angles between **From** and **To**. Angles beyond the critical angle are left out. **Intercept A**, **Gradient B** and **A + B** fit *R = A + B sin²θ* to the same coefficients and make sections of the result. The Vs of the model is used. Angles are those at the interface. Offset-dependent stretch, traveltime and spreading are not modelled. Prestack gathers cover those.

## Adaptive PSF

The image is a sum of point responses, *I(x) = Σ R(x′) h(x − x′; x′)*. For local velocity *v* the response is built in wavenumbers:

*H(k) = W(v|k|/2) · A(θ) / cos θ*,  tan θ = k_h / k_z

- *W(v|k|/2)* ties the vertical and lateral wavelength to velocity and frequency.
- *A(θ)* is a cosine taper that ends at the chosen aperture. It limits the steepest dip and sets lateral resolution, about *v / (4 f sin θ_max)*.
- 1/cos θ keeps the amplitude of a dipping bed equal to *R*.
- Q multiplies *W* by the constant-Q operator for the arrival time, so frequency falls with depth. **Frequency decay** narrows the band in the same way.
- **Survey aperture** shortens *A* where normal rays leave the survey. **Illumination tilt** turns the aperture.
- **Gaussian** replaces *A* with a lateral Gaussian that ignores dip.

Velocity, time and position take a small set of reference values. Each reflector is shared between the nearest references with linear weights that sum to one, so the response changes smoothly. Each reference needs one filter. Large surveys are split into overlapping patches. Splitting changes the result by about 0.2%.

**These responses are analytical approximations.** They describe an ideal migration with the correct velocity. They contain no migration artefacts, and unless the response comes **from the survey**, no overburden focusing and no shadow zones. The wavelet is stretched by the velocity above the interface on both sides of it, as in convolution.

### Response from the survey

**Point response → From the survey, with rays** replaces the taper by what a survey records. From points along the line, rays leave at every angle and come up through the model, smoothed over half a wavelength. A bed of dip *d* at incidence angle *g* is recorded if the rays at *d* + *g* and *d* − *g* come up at a shot and a receiver: inside the survey, within the offset range, on the side where the streamer trails, and outside a gap. The response of that dip is the mean over the recorded angles:

*H(d, q) = Σ_g s(d, g) · W(q / cos g) / cos g*,  q = v|k|/2

- Beds below salt, at the ends of the line, next to a gap or too steep for the offsets become weak or disappear.
- 1/cos *g* gives the longer wavelet of far offsets.
- **As recorded** divides by the best flat bed at the same time, so shadows stay visible. **Balanced** divides each dip by its own fold.
- With an angle stack, only the angles of the stack are used.
- The Method window maps the recorded share for any dip.

Rays stay in the plane of each inline. They carry no amplitude focusing, no diffraction around salt and no multiples, and the image is that of a correct velocity model. For those effects use full prestack modelling and migration.

**Modelled** responses are different: isolated scatterers are modelled with the one-way engine, migrated with PSPI, and the images are used as local kernels. They include the overburden and the aperture. They work in 2D kernels and in depth, and they are least reliable next to strong velocity contrasts. **Export modelled PSFs** writes a `seismodel-psf` JSON file and **PSF file** reads one, so measured kernels can be supplied.

## Eikonal / zero-offset Kirchhoff

First-arrival times solve |∇τ|² = 1/v² by factored fast sweeping, second order after a first-order start. The section is

*d(x_r, t) = ∂_t^{1/2} Σ R · B · w(t − 2τ(x, x_r))*

where *B* holds the 2D amplitude, an optional obliquity factor and an optional point-source spreading factor. Arrivals fall between samples by band-limited interpolation.

- First arrivals only. Triplications, later arrivals and energy in shadow zones are missing.
- Single scattering. No multiples or converted waves.
- Traveltime tables are kept while velocity is unchanged. A hash of the whole velocity grid controls this, so any velocity edit rebuilds them. A change of density, wavelet or gain does not.

## Acoustic exploding reflector

Reflectors fire at time zero with strength *R*, and waves travel at *v/2* to the surface. Pressure and particle velocity are solved on a staggered grid with order 2, 4 or 8 in space, order 2 in time, corrected for time dispersion, and split absorbing layers on all four sides.

- Grid step: 12, 6.5 or 4.5 points per shortest wavelength for order 2, 4 and 8. Time step: 90% of the stability limit. Both are automatic and reported after a run.
- Only the current field is stored. Memory does not grow with recording time.
- Half velocity is exact for primary normal-incidence paths. Multiples appear at wrong times, and paths that go down and up along different routes are missing.
- WebGPU is used when a physical GPU is available. Automatic skips emulated ones. The CPU takes over if it is missing, too small or fails, and the panel says so.

## One-way wave equation

For each frequency the field moves up one layer at a time with *exp(−2πi k_z Δz)*, *k_z² = (2f/v)² − k_x²*. Several reference velocities per layer are blended (PSPI) and the remainder is corrected in space (split-step). Evanescent waves decay. The lateral grid shrinks at low frequency. Layers without lateral change stay in wavenumbers.

- Diffractions, focusing and later arrivals are included.
- Dips beyond the aperture, turning waves, backscatter and multiples are not. Accuracy falls at steep angles where velocity changes sharply sideways, for example along salt flanks.
- 3D surveys run inline by inline. **Full 3D** propagates in both directions.

## Exploding reflector + migration

The zero-offset section is modelled on a padded surface and migrated with the same velocity.

| Migration | Velocity | Output |
|---|---|---|
| PSPI | Lateral changes | Depth. The time section is the depth image stretched to vertical time |
| Phase shift | Average velocity per depth | Depth or stretched time. Wrong positions where velocity varies laterally |
| Kirchhoff | Time: rms velocity. Depth: eikonal times | Time or depth |
| Reverse time | Full acoustic | Depth or stretched time |

With default settings, modelling and migration use the same velocity, so errors common to both can cancel. The section then shows an ideal velocity model. These settings move away from it:

| Setting | Effect |
|---|---|
| Migration velocity | Scales the velocity used by the migration. Low values leave diffraction tails, high values make smiles. Depth images move, time images keep flat beds in place |
| Migration velocity smoothing | Migrates with a smoothed slowness field, as a real velocity model |
| Migration aperture | Dip limit of the migration alone |
| Recorded trace interval | Traces in between are not recorded. Steep dips and shallow parts alias |
| Recorded traces: Survey only | No recording beyond the line ends, which gives edge effects |
| Noise before migration | Random noise in the band of the wavelet. RMS as a share of the largest amplitude |

The recorded trace interval is rounded to the modelling nodes and applies along the inline. A higher migration velocity uses a wider surface aperture. Raise **Edge padding** if the line ends lose amplitude.

## Advanced method setup

Zero means automatic, following **Accuracy and speed**.

| Setting | Meaning |
|---|---|
| Band edge | Frequencies below this share of the spectral peak are not modelled |
| Lateral node spacing | 1 is the alias limit v / (4 f sin θ) |
| Vertical node spacing | Share of the shortest wavelength |
| Step between references | Velocity ratio of neighbouring reference velocities |
| Traveltime station interval | Distance between eikonal tables |
| Points per shortest wavelength | Finite-difference grid |
| Time step | Share of the stability limit |

The window shows the resulting grid, time step, memory and time before you apply. Coarse values are accepted and can alias or disperse.

## Limits common to the new methods

- Isotropic acoustic P waves. VTI and TTI models need convolution.
- Finite differences, Kirchhoff and one-way (by default) treat each inline as a 2D line.
- Ghosts, multiples, converted waves and the event-based geological effects are not added. Noise, statics, gain and phase effects are.
- Q and spreading are applied to unmigrated sections as functions of time.
- Event isolation, direct-to-disk export and other trace-by-trace tools need convolution. They say so.

## Output set

**Output set** models near, mid and far angle stacks with one method and derives the rest from them, so that all sections agree with each other. Density is always that of the model. If the generated section has a method without angles, the set starts with adaptive PSF, or with 1D convolution where PSF would take over a minute.

- **Full stack**: the mean of the three stacks.
- **Intercept A and gradient B**: least-squares fit of R = A + B·sin²θ to the three stacks. Each stack stands at the mean of sin²θ over its five angles.
- **Background**: B = m·A, the main axis of the A–B cloud of the whole set, found in four passes. The axis is taken between the mean of the stacks and the scaled gradient, where noise of equal strength in the stacks counts equally, so that noise does not steepen the slope. Samples more than 1.5 standard deviations from the line are left out of the later passes.
- **Fluid section**: A·cos χ + B·sin χ. The automatic angle has tan χ = −1/m, which gives zero for every reflection on the background. χ = 0 is the intercept.
- **Relative impedance**: running sum of the full stack, less a moving average of about 1.2 periods applied twice. It has no absolute level and assumes a wavelet close to zero phase.
- **True rock**: the value of the model at the depth or vertical two-way time of each sample. Reflectivity is the normal-incidence coefficient of each boundary, put on the nearest sample.
- **Noise**: the noise settings of the model with a different seed for each stack.

On the opening model the fitted gradient correlates at 0.99 with the gradient that the same method models directly, and the relative impedance at 0.82 with the true impedance in the same band. Run `node tests/output-set.mjs`.

The converted-wave section needs the elastic method and an isotropic model. The unmigrated section needs the time domain. Angles above 35° leave the range where two terms describe the reflection well.

## Compare methods

**Compare methods** in the Method section runs the selected methods on one inline with the settings of the generated section. The first method, or the chosen reference, is compared with the others of the same kind: correlation, misfit (RMS difference over RMS of the reference) and amplitude ratio. Migrated and unmigrated sections are different data and get no numbers. Modelled and loaded PSFs are replaced by the analytical one.

**One setting, several values** keeps the method and changes one setting, such as frequency, incidence angle, migration velocity, aperture, longest offset or a gap in the survey. **Use** takes that value to the model.

## Operators and gradients

In code, `engineOperator(config, inline)` returns one interface for the Kirchhoff and one-way engines:

`forward(reflectivity)`, `adjoint(data)`, `gradient(reflectivity, observed)`, `updateBackground(config)`, `clearCache()`

`gradient` is the derivative of ½‖F r − d‖² **with respect to reflectivity at a fixed background velocity**. It is not a velocity gradient. Changing velocity also changes traveltimes, and those terms are not computed. No velocity gradient is provided.

The adjoints are exact transposes of the discrete forward operators. The finite-difference engine and reverse-time migration are not offered here, because their pair is only an approximate adjoint.

## Measured accuracy

`node tests/forward.mjs` checks these against exact answers (2,000 m/s, 20 Hz Ricker, flat and 25° beds, *R* = 0.09, waveform misfit):

| Method | Flat bed | 25° bed |
|---|---|---|
| Adaptive PSF | 0.2% | 0.3% |
| Kirchhoff | 0.5% | 1.9% |
| One-way | 0.5% | 1.8% |
| Acoustic exploding reflector | 6.3% | 5.3% |
| One-way + PSPI, phase shift or Kirchhoff, depth | 0.3–0.7% | 0.5–0.9% |
| Exploding reflector + reverse time, depth | 1.1% | 9.0% |

With both ghosts and a strong 130 ms bubble the flat-bed misfit is 0.4–0.8% for the PSF, Kirchhoff and one-way methods and 1.6–2.7% for the exploding reflector.

Diffraction arrival times are within 2.2 ms of the exact hyperbola. The adjoint identity holds to 2 parts in 10⁶, and the reflectivity gradient matches finite differences to 6 parts in 10⁶. Second-order finite differences differ from eighth order by 16%, fourth order by 1.3%.

`node tests/method-options.mjs` checks the options of v10.13:

| Check | Result |
|---|---|
| Reflectivity, five strong interfaces, against the exact series: all internal multiples / with a free surface / primaries | 0.1% / 0.1% / 0.1% |
| Reflectivity with Q = 60 against the one-way method | 2.5% |
| Flat bed at 900 m, migration velocity 92% and 108% | 2 m from the expected depth, 0 ms in time |
| Four flat layers in time, migration velocity 80%, 115% and 130%, 2 km edge padding | At most 0.6% change |
| Point diffractor, migration velocity 90% and 110% | Peak falls to 41% and 39% |
| Angle stack 20–30°, PSF and migrated, against Zoeppritz | Within 0.2% |

`node tests/method-illumination.mjs` checks the response from the survey:

| Check | Result |
|---|---|
| Ray exit where velocity grows with depth, against exact arcs | 0.2 m |
| Recorded pairs in constant velocity, against geometry, 216,000 cases | No difference |
| Complete survey at vertical incidence, against the plain response | 0.01% |
| Flat bed, angles to 40°: amplitude / wavelet against the exact stack | 0.1% / 0.2% |
| Dipping bed whose rays leave the line | 10% of its amplitude remains |

### Nine models

`node validation/forward-benchmark.mjs`: 101 bins of 20 m, 1600 m deep, 15 Hz Ricker, Balanced accuracy, constant density. Each cell gives misfit / correlation / amplitude ratio. No method was shifted or scaled to fit. The best time or depth shift was zero samples in every case.

Migrated sections, against exploding reflector + reverse-time migration:

| Model | 1D convolution | Adaptive PSF | One-way + PSPI | One-way + Kirchhoff |
|---|---|---|---|---|
| Horizontal layers | 19% / 0.98 / 0.96 | 19% / 0.98 / 0.95 | 4% / 1.00 / 1.00 | 5% / 1.00 / 1.00 |
| Dipping layers, 20° | 26% / 0.97 / 0.97 | 14% / 0.99 / 0.98 | 6% / 1.00 / 0.99 | 8% / 1.00 / 1.00 |
| Fault | 25% / 0.97 / 0.97 | 21% / 0.98 / 0.96 | 11% / 0.99 / 0.99 | 20% / 0.98 / 0.99 |
| Wedge / thin bed | 21% / 0.98 / 1.00 | 20% / 0.98 / 1.00 | 3% / 1.00 / 1.00 | 5% / 1.00 / 1.00 |
| Point diffractors | 111% / 0.74 / 1.62 | 42% / 0.94 / 1.18 | 28% / 0.96 / 0.92 | 29% / 0.96 / 0.93 |
| Channel | 24% / 0.97 / 0.96 | 20% / 0.98 / 0.97 | 6% / 1.00 / 1.00 | 9% / 1.00 / 1.00 |
| Strong lateral velocity | 35% / 0.94 / 0.91 | 32% / 0.95 / 0.92 | 6% / 1.00 / 0.96 | 12% / 0.99 / 0.98 |
| Salt | 68% / 0.75 / 0.94 | 60% / 0.81 / 0.92 | 58% / 0.83 / 1.01 | 42% / 0.92 / 1.06 |
| Complex, finely layered | 50% / 0.88 / 1.01 | 32% / 0.95 / 0.97 | 37% / 0.93 / 0.91 | 38% / 0.93 / 0.97 |

Unmigrated sections, against the acoustic exploding reflector:

| Model | One-way | Kirchhoff |
|---|---|---|
| Horizontal layers | 6% / 1.00 / 1.00 | 6% / 1.00 / 1.00 |
| Dipping layers, 20° | 7% / 1.00 / 1.00 | 8% / 1.00 / 1.00 |
| Fault | 9% / 1.00 / 0.99 | 19% / 0.98 / 0.99 |
| Wedge / thin bed | 5% / 1.00 / 1.00 | 5% / 1.00 / 1.00 |
| Point diffractors | 19% / 0.98 / 0.95 | 22% / 0.98 / 0.93 |
| Channel | 7% / 1.00 / 1.00 | 9% / 1.00 / 1.00 |
| Strong lateral velocity | 14% / 0.99 / 0.97 | 8% / 1.00 / 1.00 |
| Salt | 16% / 0.99 / 0.99 | 26% / 0.97 / 1.09 |
| Complex, finely layered | 40% / 0.91 / 0.91 | 39% / 0.92 / 0.90 |

Reading the table:

- The reference is itself a model with limits. Reverse-time images have an aperture and no illumination compensation, so differences include both sides.
- Flat layers differ by about 19% for convolution and PSF, because both stretch the wavelet with the velocity above each interface. Peaks are in the right place.
- PSF improves on convolution most for diffractors, dips and complex structure, and little for flat or thin beds.
- Below and beside salt, all fast migrated methods differ from the reference by 40–70%. Use reverse time there.
- In finely layered models the acoustic engine also carries internal multiples and scattering losses. The single-scattering methods do not.

### Cost

Complex model, one process alone, Intel(R) Xeon(R) Processor @ 2.30GHz, one thread, Node v22.24.0. Memory is growth above an idle process.

| Method | Seconds | MiB |
|---|---|---|
| 1D convolution | 0.25 | 10 |
| Adaptive PSF | 0.28 | 66 |
| Exploding reflector + RTM | 12.46 | 130 |
| One-way + PSPI | 1.36 | 49 |
| One-way + Kirchhoff | 5.99 | 69 |
| Acoustic exploding reflector | 5.85 | 91 |
| One-way | 0.81 | 34 |
| Kirchhoff | 2.54 | 75 |

Other measurements on the same computer: a 3D PSF survey of 121 × 31 bins × 600 samples took 4.4 s on one thread. The default 2D model (241 bins, 9.6 km, 20 Hz) took 13.5 s for one-way and 11.2 s for one-way + PSPI on three threads.

The WebGPU solver agreed with the CPU to 5 × 10⁻⁷ on a software GPU. It has not been run on a physical GPU, so no GPU speed or GPU memory figure is given.

### Examples

![Example sections](../validation/forward-examples.png)

Fault, point diffractors and salt. Left to right: velocity, adaptive PSF, exploding reflector + reverse-time migration (depth), then Kirchhoff, one-way and acoustic exploding reflector (unmigrated, time). The velocity functions are in `validation/forward-benchmark.mjs`. Redraw with `node validation/forward-figure.mjs`.

## Field survey

**Modelling → Field survey** makes the shot records of a whole survey. Each trace is built in four steps.

1. **Zero-offset field.** The layers of up to 101 × 101 columns become reflection strengths in vertical time, with intercept and gradient. Phase shift (Gazdag, 1978) through the average velocity of each time carries them up to the surface. This makes dips, bow ties and diffractions in 3D. Constant-Q absorption is part of this step.
2. **Offset.** The field at the midpoint of a trace is stretched along the hyperbola of the local RMS velocity. Its strength follows A + B sin²θ and the spreading of the wavefront.
3. **Other waves.** Water-layer multiples keep their own moveout and count of paths. Ghosts use the angle at each time. Head waves come from the layers in the middle of the model. The direct wave has its own ghosts. On land, surface waves have a speed that falls with frequency, and scatter from buried obstacles.
4. **Near surface and noise.** On land, the height of the ground and the weathered layer delay each source and each receiver. Noise is set against the average strength of the reflections in the middle shot.

The headers hold the shot, channel, coordinates, midpoint, offset and depths. On land they also hold elevations and statics: add the static to the trace time to reach the datum. The same project and settings always give the same traces.

**Nodes.** The wave goes down from the surface and up to the seabed. Its time and moveout leave out the last leg through the water, and its reflection point lies closer to the node. With seabed reflection R, the hydrophone records the sum of upgoing and downgoing waves and the vertical component their difference. Each water repeat adds a factor −R. SEG-Y holds one gather for each node, with trace code 11 for pressure and 12 for vertical motion.

**Repeats.** Both surveys have the same traces in the same order. Noise and errors of place are new in the second one. A change of water velocity or tide delays every leg through the water. The stack uses a trace only when it reflects on the line in both surveys. It takes out moveout with the velocities of each model, and the header statics on land. It does not take out ghosts, multiples, the direct wave or water changes. Switch those parts off to see the reservoir alone.

`node tests/field-survey.mjs` checks fold, times of flat and dipping reflectors, a point diffraction, strength, absorption, statics, refraction, multiples and the ghost notch against exact values.

Limits: the angle at a node is that of the water above it, and nodes have no horizontal components or shear waves. Moveout does not depend on dip, so steep beds at far offsets arrive slightly late. Reflections beyond the critical angle are faded out. AVO uses two terms. There are no converted waves, internal multiples or shadow zones, and lateral velocity changes bend only the vertical times. Channels outside the model see its edge. Surface waves, air wave and noise are statistical, not computed from your rock. For exact waves in complex rock, use the wave-equation methods.
