# SeisModel Studio 7.1.0

[Open the online edition](https://amham2018.github.io/SeisModel-Studio/online.html?v=7.1.0) or [the current guide](../labs/README.md). Version 10.19 rebuilt the labs, so the screens below show an earlier version. The tools for files and traces are in **Modelling → SEG-Y tools**. Narrow windows use a menu above the parameters.

## Trace conditioning

Select **Conditioning** and compare Filtered, Input and Removed in the plot menu. Try a Hampel half gate of zero to bypass spike removal. The filter subtracts the mean, applies a Butterworth magnitude response to the zero-padded spectrum and rotates phase. Inspect edge effects before interpreting amplitudes. This operates on one time trace at a time.

![Conditioned trace and parameter settings](../labs/conditioning.png)

## Velocity panel

Scan the example PP gather. The reference event is at 500 ms and 2,000 m/s. Color shows raw semblance. Gray cells have insufficient fold or energy. The optional interpretation aid in the caption ranks cells by semblance times absolute center-sample stack divided by the largest supported absolute center stack. This favors strong events. It cannot identify every reflector. Click a time to inspect the higher-resolution velocity scan. Enter previous picks in Velocity to evaluate a Dix interval under the horizontal-layer assumption.

![Time and RMS velocity scan](../labs/velocity-panel.png)

## Well calibration

In **Well synthetic**, enter one depth in metres and one two-way time in milliseconds per line, separated by a comma. Example log controls follow.

```text
500,500
800,780
1100,1020
```

Both columns must increase and cover the log. Linear interpolation between checkshots replaces sonic timing. Clearing the box restores sonic timing. Use vertical wells only.

![Checkshot interpolation](../labs/well.png)

## Interpretation safeguards

**Horizon** uses zero-mean normalized correlation. Constant windows, tied peaks and inconsistent reverse matches stop propagation. Pick depth or time includes fractional peak refinement where supported. Amplitude uses the nearest sample. The marker at the seed is assigned correlation one. Review faults manually.

![Horizon tracking and quality](../labs/horizon.png)

**Inversion** uses an explicit amplitude multiplier. A peak above one after scaling, excessive reflectivity or out-of-range impedance stops the calculation. The limits are screening controls. Choose calibration using independent well and wavelet information. The result remains an experimental small-contrast estimate.

![Inversion parameters and residuals](../labs/inversion.png)

## Field quality and geometry

In **SEG-Y**, inspect trace codes, all-zero and constant flags, offsets, scaled CDP coordinates and coordinate unit codes. The dead count includes header code 2 and all-zero samples. A header code of 0 means unspecified. A cube accepts only codes 0 or 1 and rejects mixed offsets, differing delays, missing bins and duplicates. Review zero traces before interpretation.

![Survey quality table](../labs/section.png)

For linear CDP coordinates and a declared metre or foot measurement system, the viewer tests an orthogonal affine grid. It allows an absolute normalized axis dot product up to 0.01 and a residual up to 2% of the shorter spacing. It converts feet to metres, reports the grid azimuth of increasing XL and preserves horizontal aspect ratio. Other geometries show a labeled bin fallback. The view scales the vertical axis separately. No CRS transformation or true-dip calculation is implied.

## Horizontal maps

Open **SEG-Y → Example survey → Open 3D volume**. In Sections, choose an attribute and adjust the vertical sample and gate. The gate is truncated at volume boundaries. Slice CSV exports original trace numbers, the sample window, relative coordinate and attribute. Extraction is limited to 250,000 bins and four million gated input samples. Undefined values are gray and blank in CSV.

| Gate RMS | Unsteered 3 × 3 semblance |
|---|---|
| ![RMS](rms-map.png) | ![Semblance](semblance.png) |

| Crossline slope | Inline slope |
|---|---|
| ![Crossline slope](xl-slope.png) | ![Inline slope](il-slope.png) |

Slopes use the dominant direction of a three-dimensional gradient tensor in sample and bin units. Values below 0.65 dominant energy fraction or with near-horizontal normals are withheld. A discontinuity in semblance may reflect dip, tuning or noise. Confirm it on sections.

![Dominant tensor energy fraction](tensor.png)

## Project recovery and evidence

Schema 1 adds application version and object counts. Legacy JSON without a schema can load. Invalid body and fault lists, inconsistent counts and unknown versions stop loading before model replacement. Correct a copy of the original JSON and retain the original file. Browser drafts and model saves do not embed field data.

Run record includes the current table, settings and optional checkshots. For files up to 4 MiB the fingerprint covers the whole file. Larger files use first, middle and last 64 KiB ranges. This is a sampled identity check only. When Web Crypto is unavailable the digest is null.

![Built-in reference checks](../labs/validation.png)

## Remaining engineering work

Further work includes automatic migration backups, complete processing lineage, full browser/native physics parity, custom SEG-Y mappings and revision 2, survey CRS and datum transforms, fault-constrained 3D horizon propagation, multiwell deviation and ties, calibrated model-based inversion, scalable wave-equation solvers and field validation. The current release does not certify these capabilities.
