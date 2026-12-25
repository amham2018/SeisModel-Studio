# Transform-domain processing

Open **Processing → Open transform lab**, or choose an operator from the list under **Processing**. All of them work on post-stack sections. The generated seismic is never changed.

| Operator | Use it for | Main setting |
|---|---|---|
| F-K dip filter | Removing or keeping a fan of dips | Dip range |
| Tau-P (linear Radon) dip filter | Same in short windows, including spatially aliased dips | Dip range, resolution |
| F-X prediction filter | Random noise | Filter length |
| F-X rank reduction (Cadzow) | Random noise with crossing dips | Events kept per window |
| Curvelet denoising | Random noise with curved beds and faults | Threshold |
| Kx-Ky footprint filter | Acquisition pattern in 3D | Pattern spacing |
| Trace reconstruction (POCS) | Dead or missing traces | Iterations |
| Trim statics | Short-wavelength shifts between traces | Largest correction |
| Time-frequency noise rejection | Bursts and noisy traces | Threshold |
| Structure-oriented filter | Smoothing along dip, or isolating diffractions and faults | Edge protection, output |
| Surface multiple prediction | Free-surface multiples of gentle geology | Matching filter |
| Time-variant whitening, shaping, bandpass | Resolution | Band |
| Stolt F-K migration | Constant velocity, forward or inverse | Velocity |
| Phase-shift migration | Velocity that changes with time | Velocity source |

## Memory

An operator reads one inline, one crossline or 16 slices at a time and works in small overlapping windows. The lab shows the estimated workspace. A workflow needs the original volume, one result volume and this workspace, however many stages it has. Older operators in the list may need one more copy.

For a volume saved to browser disk under **Large-volume mode**, choose **Queued Processing workflow, line by line** and press **Process to separate SEG-Y**. Only a few inlines are in memory. Crossline and slice operators cannot run this way.

## Checks

`node tests/transform-processing.mjs` uses signals with known answers:

| Check | Result |
|---|---|
| Curvelet frame, no threshold | Exact to single precision |
| F-K separation of flat and steep beds | Error −33 to −39 dB |
| Tau-P separation of aliased dips | Error −20 dB |
| Random noise, input error +4.2 dB | F-X −4.2, Cadzow −4.3, curvelet −6.7 dB |
| Reconstruction of a third of the traces | Error −24 dB |
| Diffraction energy focused by migration | 96% Stolt, 98% phase shift |
| Demigration, then migration | Error −63 dB |

`node tests/transform-browser.mjs` runs every workflow in the application. It also migrates an unmigrated exploding-reflector section of dipping beds. Its correlation with the engine's own migrated section rises from 0.60 to 0.85. For flat layers the two are identical.

## Limits

- Dips are in milliseconds or metres per trace. A dip is aliased at frequency f when dip × f exceeds half a cycle per trace. F-K cannot separate aliased dips.
- 3D volumes are processed as 2D lines. Choose **Inlines, then crosslines** to use both directions.
- Migration and multiple prediction need a time section. Migration averages velocity along each line, so strong lateral changes leave errors.
- Surface multiple prediction assumes a flat earth and zero offset.
- These tools apply to post-stack data. Prestack gathers are not processed here.
- Denoising always removes some signal. Check the **Removed** plot.
