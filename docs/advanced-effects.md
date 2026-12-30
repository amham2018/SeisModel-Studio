# Advanced effects and corrections

## Start with one trace

1. Generate a post-stack model. Under **Effects & correction**, choose **Advanced effects & corrections**. The same operators appear under **Processing**.
2. Enter an inline and crossline, or inspect a trace on the main section before opening the panel. Check whether the input label says generated or processed seismic. The latest processed volume is used when it exists. **Reset to original** in Processing clears that result.
3. Compare the blue input, yellow output and pink change. The traces share one amplitude scale. Spectra use a Hann window and one reference, the peak of the input magnitude spectrum. The lower display limit is −80 dB. The trace CSV includes original input, output and signed change.
4. **Apply to volume** processes a copy. **Add to workflow** queues a stage without applying it. **Pair with…** queues both stages, with default correction limits and 100% correction mix. Edit stages before running, especially the noise gate, gain limits and damping. The preview tests a single stage on the current input. A queued sequence uses each preceding result.
5. Save your project to retain the queued workflow. For an immediate application, add its settings to the workflow separately if you want to repeat it. Export the resulting volume through Processing. Generation settings, original amplitudes and stored library runs stay unchanged.

## Operator guide

| Experiment | Correction | Interpretation |
|---|---|---|
| Marine ghost pair | Stabilized deghosting | Two spectral delay operators with negative polarity and a positive combined echo. Set either strength to zero to bypass it. Use model ghosts copies the last generated delays and strengths. Applying the forward operator to an already ghosted section adds another pair. |
| Water-layer reverberation | Predictive dereverberation | Stationary causal feedback with signed coefficient and linear interpolation for fractional delays. The inverse subtracts the delayed input. A 60 m water layer at 1500 m/s gives an 80 ms round trip at normal incidence. This is a known-period model, not adaptive multiple prediction. |
| Time-varying Q loss | Gain-limited inverse Q | Short-time amplitude attenuation exp(−πft/Q). Inverse gain is limited in dB and tapers back to unity over the last 20% of the selected band. No dispersive phase correction. The generation panel's event-level attenuation uses a different approximation. |
| Harmonic interference | Harmonic regression | Add deterministic sinusoids or fit sine and cosine coefficients sequentially at the fundamental and each harmonic. The count includes the fundamental. Frequencies must be below Nyquist. Energy from real events at those same frequencies may also be removed. |
| Periodic residual statics | Residual statics correction | Known sinusoidal shifts along each inline, measured in native samples. A 16-tap windowed sinc interpolates fractional shifts. Samples outside the record are zero. The correction does not estimate unknown statics. |
| Calibrated colored noise | Spectral noise subtraction | Seeded AR(1) noise is scaled to a target RMS signal-to-noise ratio per trace. The correction estimates stationary noise power from leading samples. A paired experiment cannot infer a noise-only gate. Check for early reflections first. |
| Geophone response | Geophone response correction | Second-order velocity sensor with natural frequency and damping ratio. Low frequencies are attenuated and phase-shifted. The correction is regularized and gain-limited, so energy far below the natural frequency is only partly recovered. |
| Air-gun bubble train | Bubble train correction | Three delayed positive pulses. Strength falls as bⁿ and bandwidth narrows with each pulse. Set the period from a known or measured signature. The correction does not estimate it. |
| Rough-sea receiver ghost | Rough-sea deghosting | Ghost with Rayleigh roughness: coherent reflection −exp(−2(kσ cosθ)²). Higher waves or frequencies weaken the ghost and fill its notch. Scattered energy and time-varying sea state are not modeled. |
| Q velocity dispersion | Inverse Q phase correction | Phase-only constant-Q delay −T ln(f/f₀)/(πQ) in short windows. Pair it with Time-varying Q loss for both parts of attenuation. The correction has unit gain and does not amplify noise. Do not apply it to generated data that already includes Absorption Q unless you want additional dispersion. |
| Acquisition footprint | Footprint correction | Cosine amplitude striping by crossline and inline bin, fading exponentially with two-way time. The correction needs the exact pattern and does not estimate it. |

## Sampling, limits and QC

- **Time** uses the trace sampling interval in seconds for calculations. **Depth** uses an equivalent interval of 2 Δz / Vp for time-based operators. This constant-velocity assumption is approximate. Depth spectra remain in cycles per metre. For work requiring a physical time response, use time-domain data.
- **Ghost stabilization** uses the conjugate transfer function divided by squared magnitude plus damping percentage divided by 100. The inverse magnitude is capped. Exact nulls contain no recoverable signal. The zero-padded FFT retains fractional delays, with finite-record edge effects.
- **Windowed operations** round the window up to a power of two, use sine analysis and synthesis windows with 50% overlap, and include boundary frames. Check the displayed FFT length. A longer window improves frequency discrimination at the expense of time localization.
- **Wet mix** blends the full operator output with the input. Zero is an exact bypass. At 100%, noise SNR refers to 20 log₁₀(RMS input / RMS added noise). Silent traces remain silent.
- **Residual RMS** measures output minus input. **NRMS** is 200 times residual RMS divided by the sum of input and output RMS. Correlation is normalized zero-lag dot product, undefined on silent traces. A small residual does not by itself establish a good geological correction.
- Compare the original, corrected section and difference before interpreting amplitudes. Aggressive inverse filters may amplify noise. Inspect multiple traces and avoid using a single preview as survey-wide validation.
- Processing is in memory, one post-stack trace per bin. Cancel during an advanced stage to retain the previous completed result. These operators do not change the native engine, direct-to-disk generation, prestack gathers, or the physical propagation solvers.

## Regression checks

Run `node tests/advanced-effects.mjs` for controlled signals and `node tests/effects-workflow.mjs` for the Chromium workflow. Both run from the browser regression suite. The numerical checks cover impulse delays, inverse stability, time and depth, coherent noise rejection, colored noise calibration, fractional reverberation, spectral subtraction, gain caps, and bypass. They establish behavior on synthetic inputs only.
