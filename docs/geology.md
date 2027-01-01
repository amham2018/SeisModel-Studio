# Custom geological response

Open **Earth → Features**. In regional projects open **Create synthetics → Features**. Choose **Advanced / Custom**. Start with the additional switches off and Body Qp at zero. Raise a feature strength or add an object in **Body editor**. Regenerate after changes if live updates are off.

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

Open **Earth → Geology builder**. The list runs from the oldest event to the youngest. Each event changes everything above it in the list, so a fault placed before an unconformity is sealed and one placed after it cuts the cover.

| Group | Events |
|---|---|
| Folds & relief | Fold train, Dome or basin, Regional tilt, Irregular relief, Monocline |
| Faults | Fault with slip and drag, Listric growth fault, Fault blocks, Relay ramp, Ramp-flat thrust, Imbricate thrust stack, Fault-propagation fold, Strike-slip flower structure, Tectonic inversion, Polygonal faults |
| Salt & mobile shale | Diapir or salt wall, Salt pillow, Salt minibasins, Allochthonous salt sheet, Salt edge dissolved by water |
| Erosion & deposition | Unconformity with new cover, Incised valley, Channel belt, Turbidite lobes, Prograding clinoforms, Sediment waves or drift, Cross-bedded dunes, Mass-transport complex, Marker beds, Pinch-out wedge, Sand injections, Coal seams with washouts |
| Simulated deposition | Meandering rivers, Delta with sea-level cycles, Deep-water fan, Shoreface and barrier islands, Tidal channels and bars, Wind-blown dune field, Carbonate platform growth, Ice sheets and tunnel valleys, Rift lake that dries out |
| Carbonates & karst | Carbonate platform, Pinnacle reefs, Paleocave collapse, Fault-zone alteration, Cold-water coral mounds |
| Igneous & basement | Sill complex, Dyke swarm, Seaward-dipping lavas, Buried volcano, Hydrothermal vents, Crystalline basement, Stacked lava flows |
| Impacts, pipes & mud | Impact crater, Mud volcano, Gas pipes and pockmarks, Collapse pipes, Kimberlite pipe, Iceberg furrows |
| Spreading & strong rock | Pull-apart basin, Gravity rafts, Laccolith with forced fold, Layered intrusion, Stringers in salt, Fracture corridors, Permafrost |
| Fluids & rock properties | Oil and gas with flat contacts, CO₂ plume, Gas chimney, Gas hydrate and BSR, Fine layering, Sand and shale facies, Rock heterogeneity, Overpressure, Burial and uplift, Opal to quartz front, Shallow gas pockets |

Scenarios: Rift basin with growth faults, Salt basin with diapirs, Salt canopy and minibasins, Fold and thrust belt, Deepwater channels and lobes, Delta and incised valley, Carbonate platform and karst, Volcanic margin, Gas field with flat spot, CO₂ storage site, Inverted basin with flower structure, Inverted half-graben, Rivers over a faulted dome, Delta cut by growth faults, Deep-water fan pierced by salt, Barrier coast with a gas trap, Tidal estuary cut by faults, Desert dunes sealed by salt, Carbonate platform with intrusions, Rugged basement and buried hills, Oil hidden under lava flows, Coal basin cut by old rivers, Salt eaten by water, Coral mounds over shallow gas, Glaciated shelf with tunnel valleys, Salt lake in a rift, Injected sands under an opal front, Impact crater under quiet beds, Mud volcanoes and gas pipes, Salt with torn stringers, Rafts sliding on salt, Pull-apart basin on a wrench fault, Laccolith under a forced fold, Kimberlites below permafrost, Layered intrusion with ore, Dissolved salt and collapse pipes.

These shapes are drawn from simple geometry, not from a simulation of the process. Stringers act only on salt that an older event made. Permafrost and fracture corridors change the rock that is there and keep its beds.

### Working in the window

- **Click a rock** in the section to select the event that made it. The line below names the rock, its depth and its values.
- **Play history** shows the earth after each event. The slider stops at any moment.
- **Another like this** keeps the events and rocks, and changes shapes, sizes and places by up to 25%. Fluids go to the new traps.
- **Checks** name events that change nothing, lie outside the survey, or are out of order, such as a fold after a flat contact. Most have a button that repairs them.
- **Traps** finds closures of a layer or of simulated sands, and fills them.

### Traps

The top of the reservoir is followed from each crest downwards. A trap ends at its spill point, where the path first reaches the edge of the survey or a trap that is already open. Two crests inside one closure count as one trap. Across a fault the reservoir leaks only where its two sides face each other (Allan, 1989), or never if you choose **Always seal**. Where salt, erosion or an intrusion removes the reservoir, it ends and seals.

**Fill** adds *Oil and gas with flat contacts* at the chosen share of the closure. The fluid lies above a level contact inside a circle around the trap, so a neighbour inside that circle can fill too. Every cover is taken as tight. In 2D a trap is closed only along the line. In 3D the search uses up to about 2,000 positions.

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
- An imported grid or the regional workspace replaces this history. The command-line engine does not support it and says so.

### Simulated deposition

These events run a process in 10 to 120 time steps on a map of up to 24,000 cells. Every step sinks the bed, moves the sea level, erodes and deposits. The result is a stack of beds with facies and clay content. It is made once per set of values and is the same for the same **Variation**. A 2D line is a cut through a 3D simulation.

| Event | Process |
|---|---|
| Meandering rivers | Banks migrate with curvature weighted upstream (Howard and Knutson, 1984). Loops that meet are cut off. The course jumps to low ground. Bends are about 12 channel widths long. |
| Delta with sea-level cycles | The same sediment volume is laid down in every step on a graded top and an exponential front. Lobes choose the lowest direction. Rivers cut to their graded level when the sea falls. |
| Deep-water fan | Flows follow the slope with inertia, cut channels, build levees and stop as lobes. Deposits are thinner on high ground. Slopes above 4° fail. |
| Shoreface and barrier islands | The sea floor follows the equilibrium beach profile, depth = A · x^(2/3), after Dean (1977). The coast builds out in every cycle, steps back in a flooding, and the waves cut the old barrier to the same profile. Inlets move along the shore. Mud and coal fill the lagoon. |
| Tidal channels and bars | Channel width falls inland by an exponential law, as measured in estuaries (Savenije, 2005). Channels swing sideways and leave bars with mud drapes. Flats fill up to high tide. |
| Wind-blown dune field | Dunes move downwind while the ground rises. Each leaves a set of thickness spacing × rise ÷ migration (Rubin and Hunter, 1982). Wet periods lower the dunes and spread interdune beds. |
| Carbonate platform growth | Growth = G · tanh(5 · exp(−0.1 · depth)), after Bosscher and Schlager (1992), up to sea level. Exposed limestone turns to karst. Slopes steeper than the limit shed debris. |
| Ice sheets and tunnel valleys | Ice advances and melts back. Its thickness follows the plastic profile √(2τx/ρg) with τ = 50 kPa (Nye, 1952). Thicker ice cuts deeper and leaves less till. Meltwater under pressure cuts valleys whose floors rise and fall. They fill with sand, then mud. |
| Rift lake that dries out | The lake area is inflow divided by evaporation, and swings with climate. The salt in the water is kept in balance. Gypsum forms at 3.5 times and rock salt at 10 times the concentration of the full lake, and both fill the lows to a level surface. |

**Rock properties.** Porosity falls with depth: φ = 0.49 e^(−0.27 z) for sand and 0.63 e^(−0.51 z) for shale, z in km (Sclater and Christie, 1980), and 0.4173 e^(−z/2.498) for limestone (Schmoker and Halley, 1982). Clay between grains lowers it further. Vp = (1−φ)² Vm + φ Vf (Raymer, Hunt and Gardner, 1980). Vs follows Greenberg and Castagna (1992). Pores hold brine. Till has 70% of the porosity, because ice pressed on it. Rock salt has 4500 m/s and 2.16 g/cm³. Gypsum turns to anhydrite below 1000 m. **Deepest burial below present** compacts rock that was once deeper. **Porosity** scales the trend.

`node tests/stratigraphy.mjs` checks the beach profile, one shoreface sand per cycle, the width law of tidal channels, the thickness of dune sets, the sediment volume of every delta step, the front slope, the bend length, how evenly lobes fill the floor, one exposure per sea-level cycle, the rock laws, and the gas density in simulated sands.

`node tests/geology-tools.mjs` checks the ice profile, one advance per cycle, valleys that are deepest inside and hold sand below mud, the balance of salt in the lake to 1 in 10⁹, uplift against the trends, a level opal front across dipping beds, and the angle of injected sands. For traps it compares the spill point of a tilted dome within 3 m, the area above a contact within 6%, and faults that seal or leak by their throw.

Limits: the deposits replace the layers between their top and base. Older beds follow the first surface. The processes are simplified: they do not solve the flow of water, and the amounts are relative to the chosen thickness, not to years. Beds thinner than the depth step may be missed. Sizes finer than about 1/200 of the survey length are not resolved.

## Reservoir model

**Cells.** The zone runs from the top of one bed to the base of another. Each bed gets its part of the layers by its mean thickness, and layers keep their share of the bed everywhere. Folds, faults, erosion and salt act on the cells as on the beds. Depth ranges of the cells are read from the model itself, so volumes and seismic use the same rock.

**Rock types.** A normal random field with the chosen continuity is made from 240 waves drawn from the spectrum of a Gaussian (smooth), Matérn 3/2 (medium) or exponential (rough) covariance. Two limits on the field give sand, silty sand and shale their shares, so silty sand lies between sand and shale. At the wells the field gets values that agree with the logged rock and with each other (Gibbs sampling), and kriging carries the difference into the cells around. Cells crossed by a well have the logged rock in every pattern.

**Logs.** Clay comes from gamma between its 3rd and 97th percentile. Below 35% clay is sand, below 60% silty sand. Porosity comes from density (matrix 2.65, water 1.03 g/cm³), or from velocity by the relation of Raymer and others (1980).

**Porosity** has a mean and a spread per rock type and its own field with ranges 0.7 times as long. A guide map adds the chosen correlation.

**Velocity and density.** Quartz and clay mix by Hill's average. The dry frame follows the soft-sand or stiff-sand model (Dvorkin and Nur, 1996) with a critical porosity of 40% and nine contacts per grain, at the pressure of its depth. Gassmann's relation adds the fluid.

**Volumes.** Area × thickness × porosity × saturation, over net cells above the contact, divided by the volume factor. In the uncertainty run each ± covers 80% of the chances of a normal distribution, and inputs are independent. P90 is reached or passed by 90% of the models.

**Limits.** At most 200,000 cells. At most 500 well cells steer the pattern; the others only keep their own value. Contacts are level, and one zone holds one fluid. Permeability and flow are in the next section. Channels with a drawn shape come from the simulated deposits of the geology builder. The volumes describe the model you made and are not a reserves estimate.

## Interpretation and planning

**Model from data.** Points are averaged in the cells of the survey. Empty cells take the mean of coarser neighbourhoods and are then relaxed to a smooth surface. Time surfaces become depth with one interval velocity per layer. A plane is fitted to each fault. Its throw is measured from straight lines fitted to the surfaces on both sides, or typed in. The surfaces are restored before gridding the model, and the fault then cuts them sharply. Well corrections fall with the square of the distance. *Limits:* faults are planes that cross the whole survey, and crossing surfaces pinch out.

**Horizon tracking.** Traces join in order of likeness, best first. Likeness is the correlation of a window with the neighbour (70%) and with the first pick (30%). Picks snap to the peak, trough or zero crossing. *Limits:* no step larger than the chosen one, so large faults need picks on both sides.

**Real volume.** Traces are placed by their coordinates, with a plane fitted to the inline and crossline numbers. Match is the correlation of each trace after one shift and one phase for the whole survey.

**Test many models.** Layer thickness, velocity, density, event settings and contacts vary at random around the present model. Each version is modelled by convolution without noise at up to 100 traces and compared with the target after a free shift and scale. *Limits:* the ranking shows which versions fit. It is not a probability, and several geologies can fit equally well.

**Can it be seen?** Incidence angles follow the NMO hyperbola, and amplitudes the three-term equation of Aki and Richards (1980), with spreading, transmission and Q. Offsets stack up to 95% of the critical angle, 60° and 50% stretch. Noise falls with the square root of the fold. Top and base separate above a quarter wavelength. *Limits:* a layered-earth estimate without multiples, coherent noise or complex ray paths. Use Field survey to check it.

**Land surface.** Depth 0 is the highest ground. Below the ground lies a weathered layer in four velocity steps, and above it a replacement rock or air. *Limits:* traces are recorded at depth 0, and there are no surface waves or scattering from the ground.

## Reservoir and 4D

**Waves → Reservoir, 4D** takes a grid of up to 64 × 48 × 18 cells (120 × 30 on a 2D line) from the model.

- **Rock.** Sands with at least 8% porosity and at most 40% clay, and porous limestones, of the simulated deposits. Or whole layers with one porosity. Permeability in mD is 10^(12φ − 0.5) times the factor, and lower in shaly sand.
- **Flow.** Brine and one other fluid, with implicit pressure and explicit saturation. Relative permeabilities are squares of the mobile saturation. 20% of the brine does not move, nor does 20% of the oil in a waterflood. CO₂ enters the lower half of the injector's reservoir. Gas and oil start above a level contact in all the chosen rock, whether or not a trap closes. A well keeps its rate until its pressure reaches 1.6 times the start (injector) or 0.3 times (producer). Then it holds that pressure and the rate drops.
- **Fluids.** Brine 1030 kg/m³ and 0.6 mPa·s, CO₂ 650 and 0.05, oil 780 and 2, gas 200 and 0.02. Volumes are at reservoir conditions.
- **Rock physics.** Gassmann (1951). Uniform mixing averages the fluids; patchy mixing averages the rock. The dry frame changes with effective pressure P as 1 / (1 + S e^(−P/P₀)), the form used by MacBeth (2004). S and P₀ are settings, not measurements of your rock.
- **Seismic.** The line in the window uses convolution. **Make 4D volumes** uses your modelling method.

`node tests/reservoir.mjs` checks a fluid at rest, the Buckley–Leverett front, the balance of volumes, symmetry, a sealing shale, and the velocities against Gassmann. It also checks that wells in a small closed sand stop at their pressure limit.

Limits: CO₂ does not dissolve, react or stay trapped behind the plume. There are no faults that seal unless the rock is offset. The overburden does not stretch. Cells are coarser than thin beds, so fingers and thin plumes are smoothed. Use it to design and teach 4D, not to forecast a field.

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
