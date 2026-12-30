# VTI and TTI models

Open **Earth model → Anisotropy (VTI / TTI)**, or choose a preset from **Anisotropic (VTI and TTI)**. Turn anisotropy off to return to an isotropic model.

## Parameters

Vp and Vs are the velocities along the symmetry axis. Epsilon and delta are Thomsen's parameters as fractions, not percentages.

| Mode | Symmetry axis | Typical rock |
|---|---|---|
| VTI | Vertical | Flat shale |
| TTI | Normal to the beds, or a constant tilt | Folded or dipping shale. A constant 90° dip gives HTI, for vertical fractures striking across the line |

Choose where it applies:

- **Velocity range** uses one epsilon and delta for rocks inside a Vp range and fades out over 10% beyond it. Use it for shales.
- **All sediments** uses one pair everywhere below water.
- **Layer by layer** takes a list from the top, such as `0,0; 0.2,0.1`. Layers without an entry are isotropic.
- **Epsilon and delta grids** uses imported or published values.

Water, salt and other custom bodies stay isotropic. Dip is in degrees within the inline and positive when beds deepen with X. **Normal to bedding** takes dip from the model interfaces. For velocity grids it uses the smoothed structure of the velocity, and fades to flat where the structure is weak. The ε, δ and Dip buttons display the values, and all three export as SEG-Y, NPY and Parquet.

## Grids

**Marmousi2 VTI** in Grid-Based Models has published Vp, density, epsilon and delta. To use another model, such as BP 2007 TTI or Hess VTI, get it from its owner and import the velocity file. Then add epsilon, delta and dip under **Import velocity grid → Anisotropy grids**. The files need the same dimensions. Check the dip sign and units, because publishers differ. Imported anisotropy files are not stored in a project, so attach them again after loading one.

## What each method includes

| Method | VTI | TTI |
|---|---|---|
| Convolution, zero offset | Same as isotropic, because vertical velocity is unchanged | Vertical times and reflectivity use the vertical phase velocity |
| Convolution, reflection angle above zero | Adds Rüger's linear epsilon and delta term to PP | Same, with the angle measured from the bed normal |
| Prestack gathers | Exact travel times and coefficients for PP and PS | Same, with level interfaces |
| Wave equation, acoustic | Included | Included |
| Wave equation, elastic | Included | Included |
| Ray tracing, eikonal and Dijkstra sections | Included | Included |
| Ray-based shot gathers | Included | Included |
| 3D waves, acoustic, and their 3D image | Included | Included |
| 3D waves, elastic | Included | Not supported |
| Command-line engine | Not supported | Not supported |

Unsupported combinations stop with a message.

## Wave equation

The solver uses coupled pseudo-acoustic equations for horizontal and axis-normal stress in an energy-stable form. Vs along the axis is zero. For true amplitudes and S waves, choose elastic waves instead. P-wave travel times are accurate, but amplitudes are not those of an elastic medium. A weak, slow shear event can appear where epsilon exceeds delta. Epsilon is raised to delta where it is lower, and the status line reports how many cells changed. Anisotropy is elliptical within 15 nodes of the source to limit the shear event. The symmetry axis turns upright close to the absorbing layers.

`node tests/wave-aniso.mjs` compares results with exact 2D solutions:

| Check | RMS misfit |
|---|---|
| Isotropic limit | 0.3% |
| Elliptical, bed dip 0° | 0.3% |
| Elliptical, bed dip 30° and −50° | 1.8% and 2.9% |
| Elliptical, bed dip 90° | 5.8% |
| Arrival times where epsilon and delta differ | 0.11% or less |

`node tests/anisotropy.mjs` checks gather travel times, dips, tilted vertical times and presets.

## Prestack gathers

A gather uses the rock below one surface point. Interfaces are taken as level there, as in isotropic gathers, and TTI tilts the symmetry axis of the rock between them. Strongly dipping beds need ray-based shot gathers or the wave equation.

- The two legs have different slownesses in tilted rock. Offset comes from the group velocity of both.
- **PP** is the same with shot and receiver exchanged, so its coefficients are scaled to energy flux. **PS** is not: its fastest point is away from zero offset, and **Receivers lie towards** chooses the side.
- The angle axis holds the angle of the wavefront from vertical in the rock above the reflector.
- Vertical times use exact velocities with S-wave stiffness. Sections neglect it, so TTI times differ slightly: 0.04% for epsilon 0.2, delta 0.1 and a tilt of 30°.

`node tests/prestack-anisotropy.mjs` checks them:

| Check | Difference |
|---|---|
| PP and PS times against the exact least time, tilts to 90° | Below 0.0001 ms |
| Marine column with a TTI layer (30°), PP offsets to 1000 m, against the elastic wave equation | 1.1 ms. Without anisotropy 20 to 45 ms |
| Coefficients in the isotropic limit | Below 0.0000001 |

## Rays and eikonal

P waves follow the same pseudo-acoustic dispersion relation as the acoustic wave equation, so vertical times match those of convolution. Energy moves with the group velocity, which is not at right angles to the wavefront.

- **Ray tracing** conserves slowness along every interface. The two legs of a reflection have opposite slowness along the bed, and the reflection angle is half the angle between their wavefront normals. Each layer has one tilt, taken halfway down at the image point. Imported grids use the values of every cell.
- **Fast sweeping and fast marching** solve for the wavefront in each quadrant and keep it when its energy arrives between the two neighbours. Fast marching opens accepted nodes again when a later update improves them, because energy can outrun the front in tilted rock. Both reach the same times. Fast sweeping takes longer to set up.
- **Dijkstra** uses the group time of each of its 16 directions.
- Reflection coefficients are those of pressure in the anisotropic rock. With elastic reflection, the isotropic coefficient gets Rüger's linear term.

`node tests/ray-anisotropy.mjs` compares them with the exact least time:

| Check | Difference |
|---|---|
| Rays in two VTI or TTI layers | Below 0.001 ms |
| Reflection point on a bed dipping 17° | Point of stationary time |
| Fast sweeping, uniform rock, 25 m and 12.5 m grids | 1.8 to 2.5% and 1.1 to 1.5% RMS. Isotropic rock on the 25 m grid has 2.4% |
| Fast sweeping against fast marching | Below 0.0001 ms |
| Dijkstra, uniform rock, 25 m grid | 1.4 to 1.6% RMS |

## References

- Thomsen, L., 1986, Weak elastic anisotropy: Geophysics, 51, 1954–1966.
- Alkhalifah, T., 2000, An acoustic wave equation for anisotropic media: Geophysics, 65, 1239–1250.
- Rüger, A., 1997, P-wave reflection coefficients for transversely isotropic models with vertical and horizontal axis of symmetry: Geophysics, 62, 713–722.
