# SeisModel Studio workstation review · 6.1.62

## Findings and changes

| Area | Finding in 6.1.61 | Change in 6.1.62 |
|---|---|---|
| Navigation | Main section axes used bin offsets while the probe and exported traces used IL and XL. | Survey line numbers are the default. Inline sections advance in XL and crosslines in IL. Distance and zero-based indices remain available. |
| Geometry | Equally spaced annotations could fall between trace centers. Axis density did not adapt to panel width. | Tick positions follow the visible bin and sample centers. Spacing adapts to zoom and panel size. The optional grid follows the same ticks. |
| Amplitudes | The main viewer lacked numerical palette limits. | The footer shows the palette with reversed polarity when applicable and the saturation magnitude derived from volume peak and gain. Relief shading has no linear color scale. |
| Trace inspection | Displayed colors alone could conceal clipping or polarity changes. | Trace QC reads original generated samples at an IL/XL pair, reports coordinates and statistics, and locates the absolute peak. It exports the single trace and can center the section on a sample. |
| Interpretation | Measurements gave distances with little orientation information. | Depth sections report absolute apparent dip. Slices report grid azimuth, clockwise from positive Y. Time sections retain two-way time differences. |
| Dataset library | Identifying runs required opening individual datasets. | Search metadata, filter by domain and inspect bin dimensions, sampling, line ranges and sample storage directly. Filters do not restrict project backups. |
| Small displays | Extra section commands crowded the header during development. | Narrow panels hide the redundant fixed line caption and move the scale below the cursor. |

## Validation and boundaries

- Browser tests exercise survey and distance axes, the grid, trace selection, navigation between sections, signed peak location, CSV sample equality, and dataset filtering. The workspace suite includes nine viewport sizes and four layouts, with targeted theme checks.
- Manual time-domain check used line step 5, XL 2015, 4 ms sampling and sample 415. Both the trace inspector and section cursor reported 1660 ms. The mobile trace panel was checked at 390 × 844 CSS pixels.
- Trace QC targets the generated post-stack volume. A processed comparison, isolated component, or prestack gather is a separate data source. Original samples can differ from a display with clipping or an isolated event.
- The primary color view interpolates amplitudes. Compressed linked and comparison panels show the strongest signed sample per pixel. Different display algorithms can produce different appearances at low zoom. Inspect native samples before picking narrow events.
- Coordinates follow the model geometry used for exports. Local grid azimuth is not a geodetic bearing. Apparent dip is measured along a section and does not determine true structural dip.
- Headless Chromium checks do not certify Safari, Firefox, physical touch devices, dedicated GPUs, or field-data accuracy.

## Recommended next work

1. Add explicit coordinate reference system and vertical datum validation when combining surveys. Keep local grid projects distinct from georeferenced regional projects.
2. Extend trace inspection to processed data and signed A/B differences with source labels and a shared gain option.
3. Benchmark responsiveness and memory for large surveys, especially full-density wiggles and linked views.
4. Validate project recovery across browser profiles and external velocity-grid relinking. Local browser storage can be cleared or evicted.
5. Keep installation as the final phase. The full edition embeds its grids. The connected edition retrieves data on demand. Define offline data coverage, versioned upgrades, rollback and project migration before packaging either edition.
