# Advanced seismic attribute laboratory

The Advanced attributes tab contains 89 selectable options in eight categories (20 amplitude/statistics, 13 complex trace, 11 spectral, 14 structural, 9 continuity, 9 texture, 5 reservoir/integrated, 8 signal-processing). This is an independent post-stack implementation inspired by professional interpretation workflows, not a reproduction of Petrel algorithms.

## Workflow

Select original or processed seismic, search/select an attribute, set vertical half-window (1–64 samples), lateral half-window (1–3 bins), maximum dip lag (1–12 samples), target frequency, and amplitude threshold as applicable. Calculate a full volume, then choose inline, crossline or horizontal slice using the main slice controls and Refresh display. Manual color limits are optional. The RGB tool computes three tapered local spectral magnitude volumes, independently scales each channel on the displayed slice, and exports PNG. Depth frequency parameters use cycles/m, not Hz; adjust defaults to below Nyquist for depth data. Batch selection exports NPY arrays plus metadata to ZIP, subject to a 512 MiB attribute-array workspace guard, browser RAM and ZIP32 limits. Individual NPY, SEG-Y, Parquet and metadata JSON exports are available. Keep metadata with NPY and verify external reader conventions.

## Methods and limitations

- **Amplitude:** truncated local windows; population variance and moments; integrated energy and signed amplitude use physical sample interval; crest factor uses peak/RMS. Positive and negative sums are sample sums, not physical integrals.
- **Complex trace:** zero-padded FFT analytic signal, envelope, phase in degrees, wrapped phase differences for instantaneous frequency, absolute envelope derivative divided by envelope and 2π for bandwidth, envelope-weighted frequency, and stabilized sweetness. Phase/frequency near zero envelope and at trace ends are unreliable. Instantaneous Q is a bounded frequency/bandwidth heuristic, not a physical attenuation-Q inversion. Apparent polarity is sample sign, not an interpreted event polarity classifier.
  The numerical floor is 10⁻¹² times each trace’s peak envelope. Phase at or below this floor and frequency across either endpoint at or below it use a zero placeholder. Weighted frequency excludes these differences. This check cannot distinguish noise from a coherent weak signal. Inspect the envelope and source trace before interpreting low-amplitude intervals.
- **Spectral:** local cosine taper, zero-padded FFT for discrete nonnegative-bin power summaries; magnitude/phase at arbitrary selected frequency via tapered Fourier projection. Low/high split is half the Nyquist frequency. Frequency resolution is limited by window length, regardless of zero padding. RGB is a visualization, not a quantitative lithology classifier.
- **Structure:** local normalized-correlation integer lag searches on adjacent traces; inline/crossline slopes in samples per bin, dip magnitude as physical vertical-coordinate slope (m/m or s/m), azimuth from local X toward local Y. A zero slope has undefined direction and is stored as 0° throughout the grid. Use dip magnitude to distinguish flat samples from positive X dips. Second differences form a small-slope Hessian approximation; principal curvatures, mean, Gaussian curvature, shape index and curvedness are derived from this approximation. Time-domain curvature is not geometric curvature of a depth surface. Edge estimates and 2D crossline quantities are limited; no sub-sample dip fitting.
- **Continuity:** local multi-trace semblance, dip-aligned semblance with integer lags, adjacent correlation, spatial variance and eigenstructure coherence (largest eigenvalue divided by total energy of the uncentered Gram matrix, using tridiagonal reduction and bisection). Reversing trace polarity preserves eigenstructure coherence. Compare signed correlation to identify polarity changes. Chaos/fault proxies are discontinuity indicators, not actual fault probabilities. Correlation and lag searches exclude comparisons with zero energy in either window. Correlation and its discontinuity indicator use zero as a placeholder when no valid pair remains. Check trace energy before interpreting zeros. Semblance includes all traces in the aperture. Normalization preserves weak signals and can also amplify the apparent significance of noise. Larger lateral windows increase computational cost.
- **Texture:** local eight-bin histogram and symmetric vertical one-sample gray-level co-occurrence matrix (GLCM), with local peak normalization. These are trace-local textures, not full 3D directional GLCM.
- **Reservoir:** relative log-impedance is twice integrated seismic amplitude (not calibrated inversion); threshold thickness counts samples above a fraction of local peak; half-cycle thickness is a frequency-based proxy, not true bed thickness; high-frequency depletion uses the low-frequency power fraction and is not physical Q.
- **Signal processing:** finite differences, local Gaussian smoothing, RMS and demeaned normalization. The second derivative is vertical only, not a full spatial Laplacian.

No prestack AVO/AVA, elastic inversion, proprietary ant tracking, or measured fluid properties are claimed. Results require independent scientific validation; these references are methodological background rather than proof of numerical equivalence.

## References

- [Taner, Koehler & Sheriff (1979), Complex seismic trace analysis](https://doi.org/10.1190/1.1440994)
- [Marfurt et al. (1998), 3-D seismic attributes using a semblance-based coherency algorithm](https://doi.org/10.1190/1.1444415)
- [Partyka, Gridley & Lopez (1999), Interpretational applications of spectral decomposition in reservoir characterization](https://doi.org/10.1190/1.1438295)
- [Haralick, Shanmugam & Dinstein (1973), Textural features for image classification](https://doi.org/10.1109/TSMC.1973.4309314)

## Validation

All 89 options returned finite outputs on a small 3 × 3 × 64 synthetic sinusoidal volume. Eight additional focused checks passed: mean, RMS, variance, identical-trace semblance, identical-trace eigenstructure coherence, known two-sample shift, tapered spectral amplitude and analytic envelope. This does not establish general accuracy, full browser compatibility, independent export interoperability, or performance at production survey scale.
