# Custom geological response

Open **Effects → Geology → Features**. In regional projects open **Create synthetics → Features**. Choose **Advanced / Custom**. Start with the additional switches off and Body Qp at zero. Raise a feature strength or add an object in **Body editor**. Regenerate after changes if live updates are off.

| Mode | Built-in features | Additional response |
|---|---|---|
| Seismic effects only | Synthetic events | Includes configured gas delay and shadow |
| Geological bodies only | Property changes | No extra feature events |
| Bodies + residual effects | Property changes | Diffractors, karst scattering and gas shadow without a second delay |
| Advanced / Custom | Property changes | Independent switches and body Qp |

Independent editor objects are physical in all inspired modes. Regional surveys require Custom mode and a horizon beneath the seabed for physical bodies. Other regional modes retain the historical seismic-only behavior. Body extents are clipped to the sediment column. Imported velocity grids and the separate native engine do not support custom mode.

## Reproducible experiment

1. Add a gas feature at 50% lateral position with nonzero strength. For a baseline, keep global attenuation, noise, other effects and Qp overrides off.
2. Generate and open **Compare geological response**. Choose a bin through the feature. Physical and selected traces should coincide until extra effects are enabled.
3. Set Body Qp to 40, enable two-way transmission, regenerate and compare. Inspect deeper events, residual RMS, bottom two-way time shift and the Hann-windowed spectra. A depth-domain spectrum uses cycles per metre.
4. Export trace and property CSVs. The mask marks all bodies. Editor IDs follow the current one-based list order. Zero means no editor object. Save the project to preserve order, parameters and seed.

## Geological history

Open **Effects → Geology → Geological history → Open geology builder**. The list runs from the oldest event to the youngest. Each event changes everything above it in the list, so a fault placed before an unconformity is sealed and one placed after it cuts the cover.

| Group | Events |
|---|---|
| Folds & relief | Fold train, Dome or basin, Regional tilt, Irregular relief, Monocline |
| Faults | Fault with slip and drag, Listric growth fault, Fault blocks, Relay ramp, Ramp-flat thrust, Imbricate thrust stack, Fault-propagation fold, Strike-slip flower structure, Tectonic inversion, Polygonal faults |
| Salt & mobile shale | Diapir or salt wall, Salt pillow, Salt minibasins, Allochthonous salt sheet |
| Erosion & deposition | Unconformity with new cover, Incised valley, Channel belt, Turbidite lobes, Prograding clinoforms, Sediment waves or drift, Cross-bedded dunes, Mass-transport complex, Marker beds, Pinch-out wedge |
| Carbonates & karst | Carbonate platform, Pinnacle reefs, Paleocave collapse, Fault-zone alteration |
| Igneous & basement | Sill complex, Dyke swarm, Seaward-dipping lavas, Buried volcano, Hydrothermal vents, Crystalline basement |
| Fluids & rock properties | Oil and gas with flat contacts, CO₂ plume, Gas chimney, Gas hydrate and BSR, Fine layering, Sand and shale facies, Rock heterogeneity, Overpressure |

Scenarios: Rift basin with growth faults, Salt basin with diapirs, Salt canopy and minibasins, Fold and thrust belt, Deepwater channels and lobes, Delta and incised valley, Carbonate platform and karst, Volcanic margin, Gas field with flat spot, CO₂ storage site, Inverted basin with flower structure, Inverted half-graben, Rugged basement and buried hills.

### How it works

Each point is followed back through the events, youngest first. A deforming event moves the point to where it was before. A rock-forming event ends the search with its own rock. Points that pass every event take the original layer. Bodies from **Features** and the **Body editor** are added on top.

- Fault slip is measured along the fault. Throw is slip × sin(dip). Negative slip is reverse.
- Tectonic inversion uses one fault plane for both movements. Extension grows through the syn-rift beds. Inversion lifts the whole block, ends as a fold above the fault tip and fades away from the fault. It is geometric, not a mechanical restoration.
- Fluid contacts are level depths below the seabed datum. Rock values follow Gassmann with quartz grains and a fixed shear modulus.
- Positions are percentages of the survey. Depths are in metres below the seabed datum.
- The same **Variation** number gives the same shapes.

### Limits

- Movements are geometric. They do not solve stress, compaction or salt flow, and some do not conserve area.
- Beds thinner than a few metres may be missed in a column. The search step grows from 0.5 m to 5 m with model depth.
- Built-in presets keep their own relief and faults. Choose **Flat layers** for a plain start.
- An imported grid or the regional workspace replaces this history. The command-line engine and prestack gathers do not support it and say so.

## Body editor

Dimensions are radii in metres. Dip moves the centre depth along the rotated local X axis. Reef relief is asymmetric, the sill has constant vertical thickness and the fan widens and thins toward positive local X. Duplicate starts at the same position. Change the copy and press **Update selected**. Later objects override earlier overlaps. Hide retains an object for future runs.

Vs zero inherits the host Vp/Vs relationship. Explicit Vs affects elastic coefficients and converted travel times. Qp zero inherits Body Qp. A positive override is active even when the common body value is zero.

### Added bodies

| Shape | How the dimensions are used |
| --- | --- |
| Flat-based dome | Roof rises by the half thickness above a flat base at the depth. Use it for a gas column with a flat contact. |
| Volcanic cone | Height is the half thickness. The base is at the depth. |
| Saucer-shaped sill | Flat inner half. The rim rises by the half thickness. Sheet thickness is about a quarter of it. |
| Dyke or steep sheet | Radius X is the horizontal half thickness. Dip sets the inclination, and 0 is vertical. |
| Salt canopy with feeder | Sheet at the depth above a narrow stem, four half thicknesses long. |
| Prograding clinoforms | Four sigmoid beds within one unit. |
| Channel with levees | Sinuous fill with wedges on both sides. Run it across the section with an azimuth. |
| Mass-transport deposit | Lens with a flat top and seeded blocks from 82% to 118% of Vp. |
| Impact crater | Disturbed bowl with a rim and central uplift. |
| Fluid pipe | Vertical pipe of irregular radius over the full height. |
| Seabed-parallel layer | Depth is measured below the seabed, so it can represent a hydrate layer above a BSR. |
| Fracture corridor | Five narrow zones of seeded width and height. |

### Sediment trends

Cyclic bedding, compaction and overpressure change Vp on the material cell grid, and density by 35% of the Vp change. They work in every geological mode except on regional surveys and imported grids.

## Interpretation limits

These are vertical-path approximations. For each traversed body interval the attenuation exponent uses π times the reference frequency times two-way interval time divided by Qp. The wavelet bandwidth also narrows empirically. Loss adds to global Q. Two-way transmission multiplies deeper amplitudes by 1 − R² at each crossed body boundary using normal-incidence impedance reflectivity. Coda adds six seeded, decaying wavelets. Gas shadow uses the built-in gas controls. No extra gas delay is added in Custom mode.

Trace comparisons recompute the generated configuration before lateral processing. The residual includes any interaction with other selected trace effects. Spectra show the transform of each trace including the time-domain residual. The comparison is a single-bin diagnostic. It does not solve elastic wave propagation or estimate intrinsic Q from observations.

## Advanced effect windows (6.1.65)

Open **Advanced** directly beneath a Custom effect. Other effects have named Advanced buttons inside the corresponding panel. A dot marks a changed advanced value. The switch or strength controls whether the effect contributes. Editing a parameter does not automatically turn its effect on.

**Apply** commits the whole window. Live updates then queue generation. With live updates off, regenerate manually. **Reset advanced** restores the lower group in the draft. **Cancel**, **Close** and Escape discard the draft. Save the project to reproduce the settings and seed.

| Window | Experiment |
| --- | --- |
| Transmission | Start at weight 100%, exponent 2, threshold 0 and floor 0. Test a lower weight or skip weak boundaries using the absolute reflection threshold. The floor bounds cumulative transmission only. |
| Body Qp | Vary absorption and bandwidth weights separately. A reference of 0 uses the wavelet frequency. Minimum bandwidth limits body narrowing before other wavelet factors. |
| Diffraction | Set moveout velocity to 0 for RMS, or specify at least 300 m/s. Separate event gain and aperture taper from physical body contrast. |
| Karst | Compare roughness, radial phase change, base separation, base reflection and secondary scatter. |
| Gas shadow | Vary lateral radius, taper, onset and recovery in metres below the modeled shadow onset. For persistent loss leave recovery at zero. |
| Coda | Set the number, spacing, timing jitter, decay, bandwidth and seed offset. The maximum delay estimate is in wavelet periods. Late arrivals may fall outside the record. |

The other windows cover impedance events, heterogeneity, attenuation, ghosts, multiples, conversion and imaging, migration smiles, swings, random and coherent noise, trace defects, lateral amplitude, spatial variation and imaging artifacts. Related effects share a window. Some windows consolidate existing parameters.

For marine ghosts the incidence angle applies to depth geometry only. The reported first notch is the reciprocal of delay, an ideal reference for a negative ghost of equal bandwidth. Changing bandwidth changes cancellation. The processing laboratory imports model delays and amplitudes, and its inverse filter assumes matching bandwidths.

These controls use the browser synthesis engine. They are empirical or vertical-path adjustments. Verify sampling and recording length before interpreting high bandwidths or long delays. Returning advanced settings to their defaults retains legacy behavior.
