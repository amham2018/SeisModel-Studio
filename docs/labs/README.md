# SeisModel Studio 7.1.0 | Scientific labs

Open **Analysis → Scientific labs**. Select a tab and source, edit the parameters, then choose **Calculate**. The metric selector above the plot changes the displayed column. **Export CSV** includes rows beyond the preview. **Run record** saves the active result, inputs and available source metadata in JSON. Keep the original project and source files separately. The record may include a local file name.

These are temporary experiments. Changing tabs discards the active result. Examples use synthetic data. The screenshots below show the Sage theme. For a first check, start with Validation, then compare the Velocity and Inversion reference cases against the known events.

## Validation
Eleven CPU checks compare measured results with tolerances. They exercise normal incidence, velocity recovery, flat scans, spectral power, gain-only attenuation, periodic signals, isotropy, zero-input inversion, ambiguous horizons and amplitude scaling. Passing these tests alone cannot establish accuracy on field data.

![Validation table](validation.png)

## Velocity panel
Choose a time in the 61 by 61 semblance panel to refine the velocity scan. See [scoring and limits](../v71/README.md#velocity-panel).

![Velocity panel](velocity-panel.png)

## Conditioning
Inspect the input, filtered and removed components before exporting. See [filter conventions](../v71/README.md#trace-conditioning).

![Trace processing](conditioning.png)

## Velocity
Select a PP offset gather or the example. Scan around the event time and inspect semblance and fold. A boundary peak calls for a wider velocity range. The constant-velocity NMO stack is a diagnostic. For multiple layers, interval velocity requires reliable picks at both times. Generate a fresh gather after model edits.

![Velocity scan](velocity.png)

## AVO
Compare exact PP and Shuey responses for one elastic interface. Check the angle range and residuals before using the fitted gradient. The fit excludes invalid angles.

![AVO](avo.png)

## Rock physics
Vary mineral fraction and compare the mixture against bulk bounds. These are solid matrix properties. Use a separate pore model for reservoir interpretation.

![Mineral mixing](rock-physics.png)

## Spectral Q
Use the reference case to recover apparent Q near 80. Choose non-overlapping time gates with similar reflectivity and enough supported frequencies. Changes in tuning, scattering or illumination can mimic attenuation. A depth spectrum has no time-based Q estimate.

![Spectral analysis](spectral-q.png)

## 4D repeatability
Compare one trace from a generated pair or the example. Positive lag indicates a later or deeper monitor. Blank estimates indicate inadequate support or ambiguous alignment. NRMS is computed before alignment.

![4D shifts](repeatability.png)

## Inversion
Use a time trace with a known zero-phase Ricker wavelet. The reference reflectors occur at 240 and 480 ms. Increase the L1 penalty to suppress smaller spikes. Inspect residuals and **History** for convergence. The starting impedance sets the scale. The small-contrast reconstruction cannot recover missing low frequencies independently.

![Sparse inversion](inversion.png)

## Structure
Inspect the local tensor slope and anisotropy along a trace. Small anisotropy makes direction uncertain. A time slope represents moveout per distance and needs velocity information for conversion to geometric dip.

![Structure tensor](structure.png)

## Horizon
Choose a seed on the desired event and set a gate and search lag in samples. Tracking follows adjacent traces in one section and uses adjustable correlation and peak margin thresholds with a reciprocal check. Check continuity at faults and watch for cycle skips. Export the picks before closing.

![Horizon picks](horizon.png)

## VTI
Enter vertical velocities and Thomsen parameters. Compare qP, qSV and SH phase velocities versus angle from vertical. Setting all three anisotropy parameters to zero should flatten the curves. Ray tracing requires group velocities.

![Phase speeds](vti.png)

## SEG-Y

[Survey geometry and 3D attribute extraction](../v71/README.md#field-quality-and-geometry)

[Open the 3D volume guide](../v7/README.md) for survey windows, orthogonal slices, clipping and trace inspection.
Choose the vertical domain before opening a file. **First trace** is a zero-based file index. **Trace count** requests up to 256 consecutive records. Each window stops at the end of the file or 1,048,576 samples. The reader supports fixed-length big-endian revision 1 files with IBM or IEEE float samples and known extended header count. Confirm the depth convention before using depth data.

### Survey navigation

Choose **Index survey** to scan the local file in blocks. Standard trace header bytes 189–192 supply inline numbers and 193–196 supply crossline numbers. Indexing reads through the file and stores the line numbers in memory for up to one million traces. Cancel during the scan to return to file order. The index is temporary. Files with constant line headers can still be viewed in file order.

Select **Inline** or **Crossline**. The arrows step between available line numbers. To go directly to a line, enter the number and choose **Calculate**. **First position** is a zero-based offset along the sorted line. Increase it to inspect the next window. The table preserves each record’s original trace index.

![Inline section sorted by crossline](inline.png)

![Crossline section sorted by inline](crossline.png)

Repeated bins retain every trace in original file order within the bin. Display spacing is uniform, so gaps in numbering do not represent scaled map distances. Check the table for discontinuities. Select a trace for inspection and choose **Back to section** to restore the line and window.

### Section and amplitude QC
The initial view follows file order. Crossline and inline values come from the headers. The viewer aligns the first samples, without applying delay corrections. Variable delays can create apparent structure. Check acquisition geometry before interpretation. Display pixels retain the strongest signed amplitude in each vertical bin, clipped at three times section RMS. Trace statistics use the original samples.

![Synthetic fault section](section.png)

Switch the plot selector to grayscale or choose a trace statistic. The test section has 96 traces and one all-zero trace at index 66. Dead flags include code 2 and all-zero traces. Inspect the separate trace code and zero columns. Export CSV includes the full window of statistics.

![Grayscale section](gray.png)
![RMS per trace](rms.png)

### Trace to inversion
Click a trace on the section or enter a first trace and set the count to 1. Export the waveform or use **Invert trace** for time data. Check amplitude calibration, phase and wavelet frequency before interpreting the inversion. **Back to section** returns to the original trace range after a graphical pick.

![Selected waveform](trace.png)
![Selected trace inversion](trace-inversion.png)

## Well synthetic
Select an unwrapped LAS file up to 4 MiB and 50,000 rows. Supply increasing DEPT or DEPTH in M or FT, VP in M/S or DT or DTC in US/FT or US/M, plus RHOB or RHOZ in G/CC, G/CM3 or KG/M3. Condition gaps first. Set the top two-way time using independent control. The vertical-well calculation integrates sonic time and convolves normal-incidence reflectivity. Optional depth and TWT pairs override sonic timing by piecewise linear interpolation. Correct deviation externally.

![Well synthetic](well.png)

## Acquisition
Inspect fold and offsets for an ideal rolling 2D end-on spread. Adjust the CMP bin size and inspect edge coverage and empty bins. The calculation assumes every pair is active and excludes topography, obstructions and azimuthal variation.

![CMP fold](acquisition.png)

## Fluids
Sweep fluid B saturation using harmonic fluid mixing and Gassmann substitution. Check the zero substitution endpoint against the input. Use connected pore space, pressure equilibrium and a constant dry frame. Patchy saturation can violate these assumptions.

![Fluid substitution](fluids.png)

## Benchmark sampling

Open **Earth model → Grid-Based Models** and load Marmousi2. The 6.2.2 loader refines the seismic output interval for Ricker wavelets when the slowest grid velocity requires it. At 20 Hz, Marmousi2 keeps its 10 m velocity grid and uses an 8.5 m output interval. The 1.5 times peak-frequency check is a bandwidth screening rule. Finer output sampling cannot recover detail absent from the source grid.

![Marmousi2 seismic and velocity sections](marmousi2.png)
