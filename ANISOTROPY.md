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
| Prestack gathers | Exact P and SV travel times and the linear PP term. Converted-wave amplitudes stay isotropic | Not supported |
| Wave equation, acoustic | Included | Included |
| Wave equation, elastic | Included | Not supported |
| Rays, eikonal and command-line engine | Not supported | Not supported |

Unsupported combinations stop with a message.

## Wave equation

The solver uses coupled pseudo-acoustic equations for horizontal and axis-normal stress in an energy-stable form. Vs along the axis is zero. For VTI with true amplitudes and S waves, choose elastic waves instead. P-wave travel times are accurate, but amplitudes are not those of an elastic medium. A weak, slow shear event can appear where epsilon exceeds delta. Epsilon is raised to delta where it is lower, and the status line reports how many cells changed. Anisotropy is elliptical within 15 nodes of the source to limit the shear event. The symmetry axis turns upright close to the absorbing layers.

`node tests/wave-aniso.mjs` compares results with exact 2D solutions:

| Check | RMS misfit |
|---|---|
| Isotropic limit | 0.3% |
| Elliptical, bed dip 0° | 0.3% |
| Elliptical, bed dip 30° and −50° | 1.8% and 2.9% |
| Elliptical, bed dip 90° | 5.8% |
| Arrival times where epsilon and delta differ | 0.11% or less |

`node tests/anisotropy.mjs` checks gather travel times, dips, tilted vertical times and presets.

## References

- Thomsen, L., 1986, Weak elastic anisotropy: Geophysics, 51, 1954–1966.
- Alkhalifah, T., 2000, An acoustic wave equation for anisotropic media: Geophysics, 65, 1239–1250.
- Rüger, A., 1997, P-wave reflection coefficients for transversely isotropic models with vertical and horizontal axis of symmetry: Geophysics, 62, 713–722.
