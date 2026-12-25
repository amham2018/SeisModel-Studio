# SeisModel Studio v4.4 — Practical tutorial and user guide

**Created by Ameur Hamdane** · MIT License · December 2026  
[Launch SeisModel Studio](https://amham2018.github.io/SeisModel-Studio/) | [README](README.md) | [Attribute methods](ATTRIBUTES.md) | [Validation history](TEST-RESULTS.md) | [Roadmap](ROADMAP.md)

This guide follows the 12 workflow tabs in application source revision `dc04696be67fad35236b70cee4c857b51bd8032d`. The exercises are suggested configurations derived from the source, not a record of completed browser tests. The application is an experimental, idealized post-stack/post-migration convolutional modeler, not a wave-equation solver or a reproduction of proprietary processing software.

## Contents

1. [Getting started](#1-getting-started)
2. [Survey geometry](#2-survey-geometry)
3. [Earth model](#3-earth-model)
4. [Method and wavelet](#4-method-and-wavelet)
5. [Effects and correction](#5-effects-and-correction)
6. [Generate and inspect](#6-generate-and-inspect)
7. [Export and project](#7-export-and-project)
8. [R&D tools](#8-rd-tools)
9. [Processing laboratory](#9-processing-laboratory)
10. [Rock physics](#10-rock-physics)
11. [4D and uncertainty](#11-4d-and-uncertainty)
12. [Interpretation](#12-interpretation)
13. [Advanced attributes](#13-advanced-attributes)
14. [Project lab](#14-project-lab)
15. [Integrated practice exercises](#15-integrated-practice-exercises)
16. [Troubleshooting and validation](#16-troubleshooting-and-validation)
17. [Scientific references](#17-scientific-references)

## 1. Getting started

Open the live application in a current desktop browser, or download `index.html` and open it locally. No server, numerical benchmark data or external JavaScript libraries are required for basic modeling. Desktop is recommended for larger surveys and laboratory workflows. The application retains generated arrays in browser memory; export anything important before closing or refreshing.

The workflow is:

```mermaid
flowchart TD
  A[Survey geometry] --> B[Earth model]
  B --> C[Method and wavelet]
  C --> D[Effects and correction]
  D --> E[Generate and inspect]
  E --> F[Export and project]
  E --> G[R&D and processing]
  G --> H[Rock physics and 4D]
  E --> I[Interpretation and attributes]
  H --> J[Project snapshots and exports]
  I --> J
```

On desktop, the left sidebar contains the Studio logo, all twelve workflow tabs and the selected model controls. The right workspace contains generated-data statistics, the seismic section above the earth model, and laboratory results. On smaller screens the navigation becomes a two-column grid and the viewers follow the controls. Green buttons run primary calculations; blue buttons export data; pale green buttons add or update items; amber buttons reset or cancel; pale red buttons delete items. **Live updates** are enabled by default. For a sequence of many edits, turn them off, enter all values, then press **Regenerate now**. Re-enable live updates when convenient.

### First model recipe

Start small to make interactive changes inexpensive.

| Tab | Parameter | Suggested value |
|---|---|---|
| Survey geometry | Dimension | 2D |
| Survey geometry | Inline-direction length | 4000 m |
| Survey geometry | Inline-direction bin size | 25 m |
| Survey geometry | Water depth | 0 m |
| Earth model | Structure preset | Anticline + fault |
| Method & wavelet | Vertical domain | Time (legacy) |
| Method & wavelet | Samples / trace | 1501 |
| Method & wavelet | Sample interval | 2 ms |
| Method & wavelet | Wavelet / dominant frequency | Ricker / 25 Hz |
| Method & wavelet | Random seed | 12345 |
| Effects & correction | Clean / all off | Click |
| Generation | CPU threads | Automatic |

This defines 161 traces with 1501 samples each, or 241,661 float32 values (approximately 0.92 MiB for the seismic array alone). Additional arrays and graphics require more memory. The time window extends from zero to 3 s; increase the sample count if deeper events fall outside it.

## 2. Survey geometry

1. Select **2D** for one inline section or **3D** for a survey grid.
2. Enter inline-direction length and bin size. In 3D also enter crossline-direction length and bin size.
3. Check the calculated number of bins and actual spans. The bin count is floor(length / spacing) + 1.
4. Set first inline, first crossline and line number step.
5. Set origin X/Easting, origin Y/Northing and inline azimuth clockwise from north.
6. Enter water depth in metres for a marine model, or zero for a land-style datum.

For local inline distance u and crossline distance v, coordinates follow:

- Easting = X₀ + u sin(azimuth) + v cos(azimuth)
- Northing = Y₀ + u cos(azimuth) − v sin(azimuth)

Increasing local X increments the crossline number; increasing local Y increments the inline number. Coordinates are in metres; choose the appropriate coordinate reference system outside the application.

**Small 3D example:** 2000 m × 1000 m, 25 m × 25 m bins gives 81 × 41 = 3321 traces. At 1001 samples, the seismic float32 array alone is about 12.7 MiB. Begin with such a small grid before expanding.

## 3. Earth model

### 3.1 Choose a geological preset

Select **Structure preset**. The application offers 88 custom structural and procedural geological choices, covering flat layers, dipping layers, folds, faults, channels, benchmark-inspired structures, regional settings, salt, carbonates, turbidites and other geological styles.

Named benchmark-inspired choices are not the original published velocity grids. For a custom model, enable **Override preset geology**, modify the interface depths and associated Vp/density, relief and fault throw. Use **+ Add interface** to add layers, or **Reset to preset geology** to restore the preset. Keep depths positive and distinct; keep material properties positive.

At a normal-incidence acoustic interface, impedance Z = Vp × density and reflectivity R = (Z₂ − Z₁)/(Z₂ + Z₁). For Vp in m/s and density in g/cm³, impedance displayed in MRayl equals Vp × density / 1000. These are acoustic approximations, not elastic angle-dependent reflection coefficients.

### 3.2 Geological effects

Expand **Geological effects**. Choose a modeling mode:

| Mode | Meaning |
|---|---|
| Seismic effects only | Add analytic seismic signatures without introducing those built-in material bodies. |
| Geological bodies only | Introduce property contrasts into the modeled earth and synthesize their primary reflections. |
| Geological bodies + residual effects | Combine material bodies with selected residual signatures; these are approximations. |

Related sliders are grouped into Diffractors, Gas, Karst, Strong impedance and Shared position. Nonzero strength enables the corresponding feature. Adjust its count, dimensions and material contrasts where applicable. Shared depth is expressed as a percentage of the sediment interval; shared X and Y are percentages of the survey extent. Gas attenuation and pull-down are residual effect parameters, not direct fluid-property measurements.

**Exercise:** choose Geological bodies only, set gas strength 100%, gas Vp reduction 30%, gas density reduction 15%, gas radius 500 m, thickness 60 m and feature level 45%. Set shared X/Y to 50%. Generate and inspect velocity, density, impedance and seismic. Compare with zero gas strength. Exact appearance depends on the chosen layers and sampling.

### Transform lab

1. Generate a model with some noise. Open **Processing → Open transform lab**.
2. Choose **Curvelet denoising**. Compare **Input**, **Output** and **Removed**. If beds show in Removed, lower the threshold.
3. Switch **View** to **F-K spectrum** to see which dips and frequencies changed.
4. Press **Add to workflow**, add other operators, then **Run workflow**.

To migrate your own section: choose Time and **Acoustic exploding reflector** under Method & wavelet, generate, then load the workflow **Post-stack time migration of an unmigrated section**.

### Geology builder

1. Open **Effects → Geology → Geological history → Open geology builder**.
2. Choose **Start from → Rift basin with growth faults**. The preview shows the section.
3. Select an event to change its values, or drag in the preview to move it.
4. Move the fault below the unconformity in the list. It now cuts the cover too.
5. Press **Apply**. The section regenerates.

### 3.3 Independent geological body editor

Expand **Geological body editor**.

1. Choose shape: Ellipsoid, Rectangular body, Irregular salt diapir, Meandering channel or Pinch-out wedge.
2. Choose the descriptive category (Generic, Gas, Karst, Salt or Diffractor).
3. Enter local X/Y centre, depth from model datum, horizontal radii, half thickness, Vp, density and azimuth.
4. Press **Add body**. Select it from the Body dropdown to inspect or edit it.
5. To reposition, use **Pick center on model**, click inside the earth model canvas, then **Update selected** (or Add body for a new object).
6. Use **Delete selected** to remove the selected body. Regenerate after edits.

Example on the 4 km land model: ellipsoid, Gas, X = 2000 m, Y = 0 m, depth = 800 m, radius X/Y = 350/200 m, half thickness = 60 m, Vp = 1800 m/s, density = 1.8 g/cm³, azimuth = 0°. Check that the body lies within the modeled sediment column. The category is a label; properties must be entered explicitly. Bodies are clipped to the sediment interval, and overlap order matters.

### 3.4 Advanced geology and independent faults

Expand **Advanced geology & independent faults**.

- Enter fault centre X/Y, strike in degrees from local X, dip, signed throw and transition-zone width; press **Add fault**.
- Select a fault to use **Update fault** or **Delete fault**.
- Try centre X = 2400 m, Y = 0, strike = 90°, dip = 70°, throw = 100 m and width = 20 m.
- Set material heterogeneity to 5%, horizontal correlation scale 500 m, vertical scale 80 m and heterogeneity cell 20 m. Compare the earth properties and seismic with heterogeneity zero.
- Channel net-to-gross adjusts effective thickness of custom channel bodies; it is not a facies simulation.

These are analytic displacement and deterministic spatial-variation proxies. Complex fault topology, unrestricted salt overhangs and calibrated geostatistical realizations are not implied.

## 4. Method and wavelet

Choose **Method & wavelet**.

| Control | Guidance |
|---|---|
| Vertical domain | Depth matches earth model; Time uses a manually specified sample count and interval. |
| Depth sample interval | Start at 5 m; smaller values increase resolution and memory. |
| Samples / trace and interval | For time, 1501 samples at 2 ms span 3 s. |
| Ricker | Simple zero-phase wavelet; try 25 Hz. |
| Ormsby | Specify increasing corners, e.g. 5, 10, 35, 50 Hz. |
| Klauder | Specify sweep start, end and duration; end must exceed start. |
| Gaussian derivative | Alternative wavelet shape. |
| Generalized Ricker | Ricker with adjustable bandwidth. |
| Morlet | Narrow band, set by the number of cycles. |
| Butterworth | Band-pass with corners and slopes in dB per octave. |
| Berlage, Küpper | Causal source pulses. Energy arrives below the interface. |
| Air gun | Pulse with bubble oscillations. |
| Custom | Your wavelet from a text file. |

**Phase type** converts any wavelet to minimum phase. **Phase rotation** turns it by a constant angle.

**Source and recording effects** turn the pulse into a far-field signature. Tick an effect, or open **Advanced wavelet setup** for its values:

| Effect | Main settings |
|---|---|
| Source ghost | Source depth, surface reflection |
| Receiver ghost | Receiver depth, slanted cable, pressure, velocity or dual sensor |
| Bubble | Gun volume and pressure, or an entered period; strength, count and decay |
| Arrays | Guns, strings, spacing, firing error, receiver group length |
| Sensor response | Geophone natural frequency and damping |
| Recording filter | Low and high cut, slopes, minimum or zero phase |

Time zero stays at the direct pulse. **Phase after recording** can move the peak to zero time or make the signature zero phase. A measured signature loads as the **Custom** wavelet and may already contain ghosts and bubble. The ghosts in **Effects & correction** are separate: use one or the other. Wave-equation shots have their own source.

**Advanced method setup** holds the settings of the chosen forward modelling method.
| Random seed | Keep fixed for reproducible comparisons. |

The time Nyquist frequency is 1/(2 Δt), where Δt is seconds. A vertical depth sample maps approximately to a two-way time step 2 Δz/Vp; the nominal depth-domain wavelet Nyquist limit is Vp/(4 Δz). The application checks nominal frequency/corner limits against sampling. Ricker and derivative wavelets are not strictly band-limited; use sampling comfortably finer than the nominal limit and account for low-velocity inclusions or imported grids.

Inspect the wavelet preview. Compare 15, 25 and 40 Hz using the same geometry and seed, provided sampling is adequate. Higher frequency may resolve thinner beds, but resolution depends on wavelength, wavelet bandwidth and interference.

## 5. Effects and correction

Use **Clean / all off** before building a controlled experiment. This reset includes geological effect settings; verify them afterward if you intend to preserve a built-in body. Enable one effect at a time, regenerate, inspect, then combine effects. **Example noisy data** supplies a demonstration combination.

| Panel | Controls / use |
|---|---|
| Advanced imaging artifacts | Fault-edge and salt shadows, spatial phase distortion, residual alias proxy, line misties, correlated imaging noise, fault-edge diffraction. Fault-linked controls require user-defined faults; the salt shadow is a high-Vp body proxy. |
| Advanced spatial effects | Spatial Q/bandwidth variation, phase rotation, footprint, missing inline/crossline intervals, low-frequency noise, local shifts, illumination and polarity. Spatial Q variation requires nonzero Q. |
| Propagation & bandwidth | Absorption Q, frequency/amplitude decay, divergence, first and second ghost strengths and delays. |
| Coherent & incoherent noise | Random Gaussian, burst, spike, colored, linear, surface-wave, blending and footprint contributions. Also band-limited, swell, hum, ground roll, seismic interference, scatter and machinery noise. |
| Secondary events & imaging artifacts | Multiples, converted-wave proxy, migration smiles and swings. |
| Trace imperfections | Mistie, gain variation, dead/reversed traces, clipping and DC bias. |
| Amplitude imbalance & compensation | Smooth/patchy/striped/trending gains, anomaly scale/angle, compensation, known-gain benchmark and correction limits. |

### 5.1 Migration smiles

Expand **Secondary events & imaging artifacts → Migration smiles**. Try:

| Setting | Value |
|---|---:|
| Smile strength (% of primary) | 50 |
| Number of smiles | 8 |
| Smile aperture | 1500 m |
| Minimum / maximum centre depth | 20% / 75% |
| Signed curvature | +100% |
| Polarity | +1 |
| Wavelet frequency scale | 1 |
| Effective curvature velocity error | 0% |

Generate, then set curvature to −100% and regenerate. Positive curvature bends events down in time/depth away from the centre; negative bends them up. Zero curvature produces flat tapered events. Vary aperture and effective curvature velocity error independently. Migration swings have their own strength, count and aperture. These residual events are analytic simulations, not results of actual migration.

### 5.2 Surface-consistent amplitude compensation

In **Amplitude imbalance & compensation**, set smooth lateral gain contrast 12 dB, patchy contrast 6 dB, line/stripe contrast 4 dB, anomaly scale 800 m. Begin with compensation and known synthetic gain removal at zero. Generate and export uncorrected seismic if desired.

Set **Surface-consistent amplitude compensation (%)** to 50, then 100; compare results using the same seed. Use local balancing radius 500 m and maximum estimated correction 12 dB initially. Inspect lateral gain QC CSV. The algorithm smooths robust log-RMS values and excludes dead traces. Geological amplitude variations can also be affected. It is a post-stack proxy, not a prestack source/receiver decomposition. Known synthetic gain removal is an independent benchmark using the injected gain field; keep it zero when evaluating estimated compensation.

## 6. Generate and inspect

1. Select CPU threads (Automatic is a reasonable starting point).
2. Press **Regenerate now** if live updates are off.
3. Wait for generation to finish and check status, trace count, sample count and other statistics.
4. In **Earth model · material properties**, select interval Vp, density or acoustic impedance. Choose a property palette and edit color minimum/maximum. Reset color limits as needed.
5. In **Seismic viewer**, select inline, crossline or time/depth slice. Use the inline, crossline and vertical position sliders to navigate.
6. Choose rendering: variable density, interpolated density, wiggle, variable area or combined modes. Adjust gain and palette.
7. Use scroll/drag or zoom controls; double-click or **Fit / reset** restores the view. Advanced rendering contains trace skip, wiggle width, lobe colors and display polarity.

The standalone projected orthogonal cube viewer has been removed. Use the main inline, crossline and horizontal slice controls for 3D volumes.

Display gain, palettes and display polarity do not replace data-domain processing. For meaningful A/B comparison keep the same gain and color limits.

## 7. Export and project

Open **Export & project** after generation completes.

| Button / format | Typical use |
|---|---|
| Export seismic + velocity (ZIP) | Paired synthetic and velocity SEG-Y |
| Current seismic, Velocity, Density, Impedance SEG-Y | Import into external seismic interpretation tools |
| Reference / Uncorrected seismic SEG-Y | Lateral gain QC variants; reference is not necessarily fully effect-free |
| Lateral gain QC CSV | Injected, estimated and net gain per trace |
| Seismic Unix (.su) | SU workflows |
| Madagascar RSF (.rsf), Vp depth grid (.rsf) | RSF workflows |
| Raw float32 (.bin) | Binary sample arrays; preserve geometry separately |
| Trace geometry (.csv), Horizon ASCII (.txt) | Geometry and procedural horizon information |
| Dataset + NumPy (.npy) / Parquet (.parquet) | Python, ML and analytics workflows |
| Save / Load project (.json) | Reproduce configuration, not a full data archive |
| Seismic image / Earth model (.png) | Reports and presentations |

NumPy arrays use C order, shape (nx, ns) in 2D and (ny, nx, ns) in 3D, samples fastest. SEG-Y uses IEEE float32, big-endian, trace geometry and a coordinate scalar of −100. Depth sampling uses a millimetre convention; explicitly select the correct domain in external software. Verify IL/XL and XY mapping after import. Parquet includes coordinates, sample indices and domain/value columns; it is an uncompressed tabular format and can be much larger than NPY. Independent reader validation remains pending.

Example Python inspection:

```python
import numpy as np
a = np.load("synthetic.npy")  # replace with your actual exported filename
print(a.shape, a.dtype, np.isfinite(a).all())
print("min/max:", a.min(), a.max())
```

Save the configuration JSON and exports together. Imported grids are not embedded in project JSON; retain their original files. ZIP32 has size limits; use individual exports for large surveys. Avoid assuming that successful download proves external interoperability.

## 8. R&D tools

### 8.1 Import external Vp

Use **Import external velocity grid**. Supported inputs are C-order float32 NPY (nx,nz) or (ny,nx,nz), or raw little-endian float32 (geometry determined from current survey). Specify vertical interval in metres and constant density.

For a small test file:

```python
import numpy as np
vp = np.full((161, 401), 2000, dtype="<f4")
vp[:, 100:250] = 2500
vp[:, 250:] = 3200
np.save("tutorial_vp.npy", vp)
```

Set inline bin size to 25 m, vertical interval to 5 m, density to 2.2 g/cm³, then choose the file in the importer. The application switches to depth domain and adjusts geometry. Generate and inspect the two velocity contrasts. Use **Clear imported grid** before returning to procedural geology. SEG-Y/Parquet/RSF/CSV import is not currently supported.

### 8.2 Basic attributes and QC

Expand **Attributes & quality control**. Choose envelope, instantaneous phase, instantaneous frequency, RMS, similarity, variance, sweetness or difference from clean reference. Click **Compute attribute**. Export using the appropriate NPY/SEG-Y/Parquet buttons.

Click **Compute QC plots** to view amplitude histogram, central trace amplitude spectrum, current/clean trace comparison and RMS/peak statistics. The reference-to-difference energy ratio includes all enabled effects and is not necessarily pure random-noise SNR.

### 8.3 ML dataset generation

Select a small model and configure geology and noise. Enter 3 realizations initially and press **Generate training dataset**. Each ZIP is intended to contain noisy and clean seismic, velocity, density, impedance, body mask and metadata. Inspect array shapes and finite values, and compare the clean/noisy pairs. The mask denotes modeled body occupancy, not individual facies labels. The seed varies; not all geology parameters are randomized. Split labels are index-based, not leakage-safe grouped geological splits. For independent ML testing, separate geological families or seed groups explicitly. Browser multiple-download permission may be needed. Use **Cancel batch** between realizations.

### 8.4 Performance and validation

Use **Run numerical self-tests** and **Benchmark CPU generation**. The benchmark samples up to 32 traces on one thread; it is not a full scalability benchmark. **Stream seismic NPY to disk** requires a browser supporting the File System Access API and writes an already generated array, not out-of-core modeling. GPU capability detection does not mean GPU compute is used.

## 9. Processing laboratory

Start with a generated noisy time-domain model (2 ms sample interval). Open **Processing**, choose one operator, set its parameters and click **Apply operator**. Operators are sequential and non-destructive to the original synthetic.

| Operator | Suggested first experiment |
|---|---|
| Bandpass | 8–50 Hz |
| Notch | 48–52 Hz |
| AGC | 41-sample window |
| Trace RMS balance | Compare relative trace amplitude before/after |
| Spectral whitening | Inspect changes to the amplitude spectrum |
| Phase rotation | 90° |
| Predictive deconvolution | Window 21, lag 4 samples |
| Vertical median | Window 5 samples |
| Inline F-K fan filter | Maximum slope 3 samples/trace |
| Interpolate zero traces | First inject periodic missing crosslines |
| Dip-guided smoothing | Window 21 samples |

In depth domain, spectral filter frequencies are cycles/m; Hz examples cannot be reused directly. F-K is an inline filter and does not implement full 3D dip filtering. Predictive deconvolution and spectral whitening are simplified operators. Use **Compare original / output / difference** and inspect NRMS and correlation. **Reset to original** discards the processing chain. Export processed NPY or SEG-Y before changing the original model.

## 10. Rock physics

Open **Rock physics**. Units are km/s for velocity, g/cm³ for density, GPa for moduli and fractions (0–1) for porosity/saturation. Initial example:

| Input | Value |
|---|---:|
| Initial Vp / Vs | 3.2 / 1.7 km/s |
| Initial bulk density | 2.25 |
| Porosity | 0.22 |
| Mineral bulk modulus | 37 GPa |
| Initial fluid K / density | 2.5 GPa / 1.05 |
| Replacement fluid K / density | 0.08 GPa / 0.20 |
| Replacement saturation | 0.50 |
| Effective pressure change | 0 MPa |

1. Press **Calculate substitution**. Inspect substituted Vp, Vs, density and dry modulus.
2. Repeat with replacement saturation zero to check the identity case.
3. Try **Estimate Gardner density** or **Estimate Castagna Vs** separately; these change initial inputs and are empirical relationships, not universal laws.
4. If applying pressure sensitivity, record the empirical modifier separately; it is not a coupled poroelastic solution.
5. Create and select an independent geological body in Earth model, then **Apply to selected body**. Regenerate and compare.

Gassmann assumes isotropic low-frequency fluid substitution, constant shear modulus and a consistent porous mineral/frame/fluid model. The fluid mixture uses a harmonic bulk-modulus relation. Nonphysical input combinations may be rejected. Vs is used for the rock physics calculation, not for elastic prestack seismic modeling.

## 11. 4D and uncertainty

### 11.1 Time-lapse seismic

1. Generate a procedural baseline and save a snapshot if desired.
2. Open **4D & uncertainty → Time-lapse seismic**.
3. Choose Background layer (default) or Independent body. Independent bodies must already exist in the generated baseline.
4. Select an available **Monitor target** from the dropdown.
5. Set Vp change −5%, density change −2%, body thickness change 0% (body only), and additional monitor noise 0% initially.
6. Click **Generate baseline / monitor**. Inspect baseline, monitor and difference.
7. Export paired NPY ZIP. Repeat with extra monitor noise to explore repeatability.

NRMS = 200 × RMS(monitor − baseline) / [RMS(monitor) + RMS(baseline)], expressed as percent. The displayed squared zero-lag correlation is not a full predictability calculation. Geometry and seed are retained, and the output sampling window is fixed. Imported grids do not support this layer/body editing workflow. The tool is a parametric synthetic change experiment, not a reservoir simulator.

### 11.2 Uncertainty ensemble

Choose a small procedural model. Expand **Uncertainty ensemble**. Start with 5 realizations, Vp uncertainty 5%, density 3%, layer depth 3%, fault throw 10%, wavelet frequency 5% and noise 5%. Press **Generate ensemble**. Use cancellation if necessary. Inspect P10/P50/P90 and standard deviation, then export the quantile ZIP.

The ensemble uses seeded independent uniform perturbations, fixed sampling and samplewise amplitude quantiles. P10 means the 10th percentile of sample amplitude here, not a petroleum-resource exceedance convention. Model depth changes beyond the fixed sampling window may be truncated. The workspace is limited to 30 million realization-samples; reduce size or count if rejected.

## 12. Interpretation

Open **Interpretation** after generating a model.

- **Open inline / pick horizon:** click reflector samples in the Laboratory results canvas. Use the main inline selector to choose the section.
- **Track from last horizon seed:** choose tracking radius (e.g. 8 samples) and track from the latest manual horizon pick. Inspect continuity carefully near faults and crossing reflectors.
- **Pick fault points:** click interpreted fault positions. These are points, not reconstructed fault surfaces.
- **Clear picks:** remove current picks.
- **Structural horizon map:** select a one-based model horizon index and compute the procedural depth map.
- **Adjacent horizon thickness map:** compute the vertical separation from the selected interface to the next one; requires two adjacent horizons.
- **Pseudo-well logs at selected bin:** use main inline/crossline selectors to position the well; inspect Vp, density and impedance versus depth.
- Export picks, map and well logs using CSV buttons.

The maps are based on known procedural model geometry, not a surface reconstructed from the manual picks. Thickness is vertical rather than true stratigraphic thickness. Automatic tracking is a local amplitude-extremum search on one inline; it is not robust multi-horizon 3D tracking. Clear picks when changing geometry.

## 13. Advanced attributes

The catalog includes 89 selectable options. See [ATTRIBUTES.md](ATTRIBUTES.md) for mathematical definitions, assumptions, units and references.

| Category | Count | Examples |
|---|---:|---|
| Amplitude & statistics | 20 | RMS, energy, extrema, variance, moments, median |
| Complex trace | 13 | Envelope, phase, quadrature, frequency, sweetness |
| Spectral | 11 | Magnitude, spectral phase, centroid, entropy, bandwidth |
| Structure & curvature | 14 | Inline/crossline slope, azimuth, principal curvature proxies |
| Continuity & discontinuity | 9 | Semblance, eigenstructure coherence, chaos, correlation |
| Texture | 9 | Histogram entropy, GLCM statistics, roughness |
| Reservoir & integrated | 5 | Relative log-impedance, integrated amplitude, threshold thickness |
| Signal processing | 8 | Derivatives, smoothing, normalization |

### 13.1 Calculate an attribute

1. Select **Advanced attributes**.
2. Search for RMS, envelope, coherence, curvature or another keyword.
3. Choose **Current synthetic seismic** or **Processing lab output** (the latter requires processing the current generated model).
4. Set vertical half-window 8 samples (17 samples in the interior), lateral half-window 1 bin, maximum dip lag 4 samples. Choose the target frequency or thickness threshold when relevant.
5. Click **Compute attribute**. Use **Cancel** if needed.
6. Under **Attribute display**, choose inline, crossline or time/depth slice. Adjust main slice selectors, then **Refresh display**.
7. Select automatic or manual palette and color limits; use **Seismic / attribute comparison**.
8. Export attribute NPY, SEG-Y, Parquet and metadata JSON.

**Recommended sequence:** RMS amplitude for amplitude anomalies; envelope for reflection strength; multi-trace semblance and eigenstructure coherence for discontinuities; local dip and curvature for structures; spectral centroid for frequency variation. Use 3D for meaningful crossline and azimuth attributes. Low-energy windows, trace edges and integer-lag dip estimates have limitations. Time-domain curvature is not geometric depth curvature.

### 13.2 RGB spectral decomposition

For time-domain data at 2 ms, use red 10 Hz, green 25 Hz and blue 40 Hz. Expand **RGB spectral decomposition**, enter the frequencies, press **Compute RGB blend**, choose slice position and refresh. Export PNG with **Export RGB slice PNG**. For depth data at 5 m, try 0.01, 0.025 and 0.04 cycles/m instead; all must remain below 0.1 cycles/m Nyquist. RGB channels are individually normalized on the displayed slice, so colors are not direct quantitative lithology indicators.

### 13.3 Batch attributes for ML

Expand **Attribute export & batch**, select multiple attributes using Ctrl/Cmd-click, then **Generate attribute ZIP**. Begin with RMS, envelope and coherence on a small 3D model. The ZIP contains NPY arrays and metadata. Verify data alignment and units before concatenating feature tensors. Batch array memory is capped at 512 MiB; actual peak browser memory may be higher. Do not label fault likelihood or attenuation proxies as measured physical properties.

## 14. Project lab

Use named snapshots for comparisons.

1. Generate a clean baseline.
2. Enter Snapshot name = Baseline and click **Capture current dataset & config**.
3. Modify geological or seismic effect parameters and regenerate.
4. Capture a second snapshot named Monitor or Noisy.
5. Select Baseline and click **Compare selected with current**; both datasets must have matching geometry and sampling.
6. Use **Restore selected configuration** to restore inputs, then regenerate. Undo/redo acts on captures, not every parameter edit.
7. Export selected NPY, project manifest and QC report. Delete unneeded snapshots to reduce retained memory.

The manifest stores configuration metadata and processing history, not all volume arrays. Export actual data separately. Imported grids need separate source files. The QC report is a text record of the latest laboratory result, not an independently validated certificate.

## 15. Integrated practice exercises

| Exercise | Workflow | Suggested QC |
|---|---|---|
| Structural interpretation | Small 3D Horst and graben → add fault → generate → pick → coherence/curvature | Compare discontinuities to modeled interfaces |
| Gas and karst | Clean layers → enable body-mode gas/karst separately → export material properties | Verify spatial and depth alignment of contrasts |
| Thin-bed resolution | Thin-bed wedge → 15/25/40 Hz Ricker → spectral RGB | Compare tuning interference; do not equate half-cycle proxy with true thickness |
| Migration artifacts | Clean baseline → capture → smiles +100% then −100% → compare | Check zero strength, curvature direction, aperture |
| Amplitude processing | Inject lateral gain → estimate compensation → export gain CSV | Check residual gains and potential geological amplitude distortion |
| Time-lapse reservoir | Add gas/reservoir body → rock physics estimate → baseline → 4D target changes | Check NRMS, difference, identical geometry |
| ML feature preparation | Generate 3 small noisy/clean realizations → compute attribute batch | Check shapes, dtype, finite values, mask semantics and split leakage |

These are learning experiments with idealized data. Record the seed, configuration, source revision, units, sampling and export filenames for reproducibility.

## 16. Troubleshooting and validation

| Symptom | Action |
|---|---|
| No seismic / old image | Check status, regenerate, verify live updates and time/depth coverage. |
| Frequency exceeds Nyquist | Reduce wavelet frequency or sample interval; attribute frequency in depth is cycles/m. |
| Body not visible | Check strength, coordinates, depth, body size, sediment bounds and display limits. |
| 4D target unavailable | Generate a procedural baseline; select an existing background layer or create a body and regenerate. |
| Attribute input unavailable | Generate current seismic or apply a processing operator first. |
| Long calculations / browser memory errors | Reduce dimensions, samples, ensemble/batch count, attribute windows or retained snapshots. |
| Missing multiple downloads | Allow browser downloads or export individually. |
| SEG-Y axes appear wrong | Explicitly check time/depth domain, sample interval convention, inline/crossline and coordinate scalar. |
| Import fails | Check float32, C order, shape, positive finite Vp, depth interval and geometry. |
| Latest feature not visible | Refresh after checking GitHub Pages deployment; save projects before refreshing. |

### Validation checklist

- Verify simple normal-incidence reflection coefficients against hand calculations.
- Use a fixed seed and compare single-thread and multi-worker output.
- Confirm zero-strength effects do not add artifacts.
- Check imported material grids and generated exports with independent readers.
- Compare attribute results against known analytic signals.
- Inspect the same slice, scaling and geometry in all comparisons.
- Distinguish unit-level tests from complete runtime/scientific validation.

See [TEST-RESULTS.md](TEST-RESULTS.md) for historical and focused checks. This tutorial does not certify full browser execution, scientific fidelity or external export compatibility.

## 17. Scientific references

These references establish methodological background; the Studio uses independent simplified implementations. The links below are drawn from the repository's existing documentation and application references; link availability was not independently rechecked for this tutorial.

- [SEG Wiki — Seismic Data Analysis](https://wiki.seg.org/wiki/Seismic_Data_Analysis): convolutional modeling and processing background.
- [SEG open data](https://wiki.seg.org/wiki/Open_data), [SEAM open data](https://seg.org/seam/open-data/), [OpenFWI data](https://openfwi-lanl.github.io/docs/data.html): benchmark context and actual datasets.
- [Taner, Koehler & Sheriff (1979), Complex seismic trace analysis](https://doi.org/10.1190/1.1440994): complex trace attributes.
- [Marfurt et al. (1998), 3-D seismic attributes using a semblance-based coherency algorithm](https://doi.org/10.1190/1.1444415): coherence and semblance.
- [Partyka, Gridley & Lopez (1999), Interpretational applications of spectral decomposition in reservoir characterization](https://doi.org/10.1190/1.1438295): spectral decomposition.
- [Haralick, Shanmugam & Dinstein (1973), Textural features for image classification](https://doi.org/10.1109/TSMC.1973.4309314): texture measures.
- [SEG technical standards](https://seg.org/technical-standards/), [NumPy format](https://numpy.org/doc/stable/reference/generated/numpy.lib.format.html), [Apache Parquet](https://parquet.apache.org/docs/file-format/): data exchange.

For detailed attribute limitations, consult [ATTRIBUTES.md](ATTRIBUTES.md). For outstanding development, consult [ROADMAP.md](ROADMAP.md).

---

SeisModel Studio v4.4 · Created by Ameur Hamdane · [MIT License](LICENSE)

## Velocity overlay on seismic

In the seismic viewer, expand **Velocity overlay**, enable **Overlay interval Vp on seismic**, and adjust opacity from 0 to 100% (default 35%). Independent color limits default to 1500–5500 m/s; the overlay follows the earth-model velocity palette. Inline, crossline and horizontal slice navigation and zoom are shared with seismic. Depth-domain overlay samples interval velocity at the seismic depth; time-domain overlay maps each material column using vertical two-way travel time. This is not migration-based registration, and residual seismic shifts are not compensated. Out-of-model samples remain transparent. The overlay is display-only; numerical exports are unchanged. The projected 3D cube viewer remains removed, while 3D modeling and standard slices remain supported. Five focused depth/time lookup assertions passed; browser rendering and performance remain to be tested.


## Laptop GPU setup and performance benchmarking
See the [GPU setup and benchmarking user guide](GPU-USER-GUIDE.md) for configuring Firefox, Google Chrome and Microsoft Edge on Windows, verifying WebGPU, running the Compute & Performance benchmark and interpreting the documented 3.60× observed FFT improvement. This is a benchmark-specific observation, not a general solver speedup.
