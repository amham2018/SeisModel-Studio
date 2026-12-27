# Scientific lab and SEG-Y tools

## Scientific lab

Open **Modelling → Scientific lab**. Six experiments run on the model you generated. Click a layer on the section at the top: every experiment uses the rock, depth and place you clicked. No rock properties have to be typed in. A sentence says what was found. Save the numbers as CSV and the figure as PNG.

The layers are read from the model at up to 220 places along the line. Slices of about a metre in a row, as in a fault zone, count as one layer. In a 3D survey choose the inline at the left.

### Resolution
Which layers can this survey see? Layers thicker than the tuning thickness are resolved. Thinner ones give one merged reflection. Hidden ones fall below the weakest visible reflection. The table gives the peak frequency each layer needs. Absorption lowers the frequency with depth. Tuning thickness is 0.195 v/f, for a Ricker pulse of peak frequency f.

![Resolved and thin layers beside the section at the same frequency](lab-resolution.png)

### Amplitude with angle
How will a boundary look at far offsets? Exact reflection against angle for the top and base of the layer, a crossplot of intercept and gradient for all boundaries of the line, and the angle gather. Classes I to III follow Rutherford and Williams (1989), and class IV Castagna and Swan (1997). Click a point in the crossplot to go to its boundary.

![Reflection against angle, crossplot and angle gather](lab-avo.png)

### Fluid change
Would gas, oil or CO₂ in this layer show? Brine is replaced above a contact with Gassmann's equation. The result shows before, after and difference with the noise between two surveys, and says whether the change is visible. Porosity comes from the density, for quartz grains and brine, unless you enter it. The fluids mix evenly and the rock frame stays the same. Patchy saturation and pressure changes are not included.

![Section before and after gas replaces brine, and the difference](lab-fluids.png)

### Velocity analysis
Would picked velocities give the true ones? A gather is computed over the layers at the marked place, as if they were flat, then scanned for velocity. Click the semblance to add or remove picks. The gather corrected with the picks and the interval velocities after Dix (1955) are drawn beside the true ones.

![Gather, semblance with picks, corrected gather and interval velocity](lab-velocity.png)

### Impedance
How well can rock be recovered from the seismic? Noise is added to the section and every trace is inverted by least squares. Frequencies below the chosen limit come from the model, as they would come from wells. A phase or frequency error of the wavelet shows what a poor well tie costs.

![Seismic with noise, true impedance, recovered impedance and one trace](lab-inversion.png)

### Anisotropy
What goes wrong if shale is treated as isotropic? P and SV wavefronts in the layer, the moveout left after a hyperbolic correction, and the depth error from using moveout velocities as vertical ones. Values start from the model where it is anisotropic (Thomsen, 1986).

![P and SV wavefronts and the moveout left over](lab-anisotropy.png)

### Limits
Sections are convolved from the layers below each place, without diffractions or migration. For those use the modelling methods and the wave equation windows. `node tests/model-lab.mjs` checks the calculations against known answers.

## SEG-Y tools

Open **Modelling → SEG-Y tools** to read SEG-Y files and check traces. Select a tool and source, edit the parameters, then choose **Calculate**. **Export CSV** includes rows beyond the preview. **Run record** saves the active result, inputs and source metadata in JSON. The record may include a local file name. Changing tools discards the active result.

### SEG-Y

[Survey geometry and 3D attribute extraction](../v71/README.md#field-quality-and-geometry)

[Open the 3D volume guide](../v7/README.md) for survey windows, orthogonal slices, clipping and trace inspection.
Choose the vertical domain before opening a file. **First trace** is a zero-based file index. **Trace count** requests up to 256 consecutive records. Each window stops at the end of the file or 1,048,576 samples. The reader supports fixed-length big-endian revision 1 files with IBM or IEEE float samples and known extended header count. Confirm the depth convention before using depth data.

#### Survey navigation

Choose **Index survey** to scan the local file in blocks. Standard trace header bytes 189–192 supply inline numbers and 193–196 supply crossline numbers. Indexing reads through the file and stores the line numbers in memory for up to one million traces. Cancel during the scan to return to file order. The index is temporary. Files with constant line headers can still be viewed in file order.

Select **Inline** or **Crossline**. The arrows step between available line numbers. To go directly to a line, enter the number and choose **Calculate**. **First position** is a zero-based offset along the sorted line. Increase it to inspect the next window. The table preserves each record’s original trace index.

![Inline section sorted by crossline](inline.png)

![Crossline section sorted by inline](crossline.png)

Repeated bins retain every trace in original file order within the bin. Display spacing is uniform, so gaps in numbering do not represent scaled map distances. Check the table for discontinuities. Select a trace for inspection and choose **Back to section** to restore the line and window.

#### Section and amplitude QC
The initial view follows file order. Crossline and inline values come from the headers. The viewer aligns the first samples, without applying delay corrections. Variable delays can create apparent structure. Check acquisition geometry before interpretation. Display pixels retain the strongest signed amplitude in each vertical bin, clipped at three times section RMS. Trace statistics use the original samples.

![Synthetic fault section](section.png)

Switch the plot selector to grayscale or choose a trace statistic. The test section has 96 traces and one all-zero trace at index 66. Dead flags include code 2 and all-zero traces. Inspect the separate trace code and zero columns. Export CSV includes the full window of statistics.

![Grayscale section](gray.png)
![RMS per trace](rms.png)

#### Trace to inversion
Click a trace on the section or enter a first trace and set the count to 1. Export the waveform or use **Invert trace** for time data. Check amplitude calibration, phase and wavelet frequency before interpreting the inversion. **Back to section** returns to the original trace range after a graphical pick.

![Selected waveform](trace.png)
![Selected trace inversion](trace-inversion.png)

### Conditioning
Inspect the input, filtered and removed components before exporting. See [filter conventions](../v71/README.md#trace-conditioning).

![Trace processing](conditioning.png)

### Spectral Q
Use the reference case to recover apparent Q near 80. Choose non-overlapping time gates with similar reflectivity and enough supported frequencies. Changes in tuning, scattering or illumination can mimic attenuation. A depth spectrum has no time-based Q estimate.

![Spectral analysis](spectral-q.png)

### Inversion
Use a time trace with a known zero-phase Ricker wavelet. The reference reflectors occur at 240 and 480 ms. Increase the L1 penalty to suppress smaller spikes. Inspect residuals and **History** for convergence. The starting impedance sets the scale. The small-contrast reconstruction cannot recover missing low frequencies independently.

![Sparse inversion](inversion.png)

### Validation
Eleven CPU checks compare measured results with tolerances. They exercise normal incidence, velocity recovery, flat scans, spectral power, gain-only attenuation, periodic signals, isotropy, zero-input inversion, ambiguous horizons and amplitude scaling. Passing these tests alone cannot establish accuracy on field data.

![Validation table](validation.png)

## Where the earlier labs went

Version 10.19 replaced the labs that worked on typed-in numbers.

| Earlier lab | Now |
|---|---|
| Velocity, Velocity panel | Scientific lab, Velocity analysis |
| AVO | Scientific lab, Amplitude with angle |
| Fluids, 4D repeatability | Scientific lab, Fluid change |
| VTI | Scientific lab, Anisotropy |
| Well synthetic | Well tie |
| Horizon | Real sections, Horizons |
| Acquisition | Survey designer |
| Rock physics (mineral mixing), Structure (tensor slope along a trace) | Removed |

## Benchmark sampling

Open **Earth model → Grid-Based Models** and load Marmousi2. The 6.2.2 loader refines the seismic output interval for Ricker wavelets when the slowest grid velocity requires it. At 20 Hz, Marmousi2 keeps its 10 m velocity grid and uses an 8.5 m output interval. The 1.5 times peak-frequency check is a bandwidth screening rule. Finer output sampling cannot recover detail absent from the source grid.

![Marmousi2 seismic and velocity sections](marmousi2.png)
