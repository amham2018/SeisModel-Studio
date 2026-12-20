# SeisModel Studio 7.0.0 | SEG-Y volumes

Historical guide. [Read the 7.1 changes to geometry, trace flags and attributes](../v71/README.md).

[Open the workstation](https://amham2018.github.io/SeisModel-Studio/online.html?v=7.0.0)

## Try the example

Open **Analysis → Scientific labs → SEG-Y → Example survey**. Choose **Open 3D volume** to inspect the synthetic fault. The example contains 64 crosslines, 48 inlines and 256 samples at 2 ms. It runs locally. The screenshots below use a separate shuffled 48 × 32 test survey to check trace identity.

## Select a survey window

Choose time or depth, select a local file, then click **Index survey**. Expand **3D volume**. Enter the first inline and crossline numbers, followed by the number of lines along each axis. For a smaller window, reduce the counts before changing the first lines. The data size estimate covers the amplitude array. The application checks the memory budget again before loading.

![Volume selection and memory estimate](volume-window.png)

## Inspect the intersection

Drag to orbit or use the arrow keys. Scroll to zoom. Move the crossline, inline and vertical sliders to position the gold marker. The readout identifies the original zero-based file trace, sample index and amplitude. Display gain does not change the amplitude readout. Choose **Inspect trace** to open that waveform. Time data also supports **Invert trace**.

![Intersecting sections and trace readout](oblique.png)

Use the camera selector or press 1 for oblique, 2 for inline, 3 for crossline or 4 for plan when the canvas has focus. The vertical axis is relative to the first recorded sample. Header delay appears below the viewer. Horizontal distances are in bins. The display does not reconstruct georeferenced distances or true dip.

![Inline view](inline-view.png)

![Plan view at 200 ms](plan.png)

## Inspect a clipped volume

Change **Sections** to **Volume** on a WebGL 2 device. Set a clipping direction, then adjust clip position, cutoff and gain. The preview uses normalized 8-bit values and may reduce the grid resolution. Use **Sections** for the original sample readout. If the graphics device cannot render the preview, the viewer returns to sections.

![Volume clipped along X](clipped.png)

## Input limits

- Fixed-length big-endian SEG-Y revision 1, format 1 IBM or format 5 IEEE float. Use standard inline and crossline headers and a known extended header count. Depth input follows the workstation convention of depth increment in metres multiplied by 1,000.
- Index up to one million records. A selected cube holds at most 16,777,216 float32 samples, or 64 MiB of amplitudes. Memory for indexing, textures and rendering is additional.
- Select at least two lines on each horizontal axis. Each axis needs constant numbering increments. A cube requires one trace per bin with matching sampling and delay. Gaps and duplicates stop loading. Use the [line viewer](../labs/README.md#survey-navigation) to investigate them.
- The local file and cube are temporary. Loading them leaves the generated earth model and seismic project unchanged.
