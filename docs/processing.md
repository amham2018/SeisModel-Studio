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
| Structural smoothing (3D) | Random noise, with sharp faults for the median and the edge-preserving mean | Average, radius |
| Nonstationary prediction, RNA (3D) | Random noise with curved and crossing beds | Smoothing radius of the filters |
| Rank reduction (3D damped MSSA) | Strong random noise | Events kept per window |
| Diffusion along the beds (3D) | Random noise next to faults and channels | Iterations, edge threshold |
| Non-local means (3D) | Random noise with thin detail | Strength |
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

`node tests/denoise-3d.mjs` adds random noise to curved beds in 3D. The input error is +3.7 dB. Errors after one run with default settings and a dip search of 8 ms per trace:

| Operator | Curved beds | With a fault |
|---|---|---|
| F-X prediction, inlines then crosslines | −7.2 dB | – |
| Cadzow, inlines then crosslines | −9.4 dB | – |
| Structural smoothing: weighted mean / median / edge-preserving | −8.1 / −6.9 / −5.5 dB | −7.7 / −6.6 / −5.4 dB |
| RNA | −8.8 dB | −8.4 dB |
| Rank reduction, 3D | −12.3 dB | −11.3 dB |
| Diffusion along the beds | −13.6 dB | −11.4 dB |
| Non-local means | −11.8 dB | −10.1 dB |

These beds are smooth and the noise is random, which suits all of these methods. Real data gives smaller gains.

The methods follow Fomel (2009) and Liu and Chen (2013) for RNA, Oropeza and Sacchi (2011) and Huang and others (2016) for rank reduction, Luo and others (2002) for the edge-preserving mean, and Buades and others (2005) for non-local means.

`node tests/transform-browser.mjs` runs every workflow in the application. It also migrates an unmigrated exploding-reflector section of dipping beds. Its correlation with the engine's own migrated section rises from 0.60 to 0.85. For flat layers the two are identical.

## Limits

- Dips are in milliseconds or metres per trace. A dip is aliased at frequency f when dip × f exceeds half a cycle per trace. F-K cannot separate aliased dips.
- The operators marked 3D read blocks of up to 24 inlines plus a margin. They need a copy of the volume and cannot run in disk processing on a 3D survey. Their dips come from the correlation of neighbouring traces, so set the largest dip above the steepest bed.
- The other operators process 3D volumes as 2D lines. Choose **Inlines, then crosslines** to use both directions.
- Migration and multiple prediction need a time section. Migration averages velocity along each line, so strong lateral changes leave errors.
- Surface multiple prediction assumes a flat earth and zero offset.
- These tools apply to post-stack data. Prestack gathers are not processed here.
- Denoising always removes some signal. Check the **Removed** plot.
