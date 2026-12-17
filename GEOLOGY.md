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

## Body editor

Dimensions are radii in metres. Dip moves the centre depth along the rotated local X axis. Reef relief is asymmetric, the sill has constant vertical thickness and the fan widens and thins toward positive local X. Duplicate starts at the same position. Change the copy and press **Update selected**. Later objects override earlier overlaps. Hide retains an object for future runs.

Vs zero inherits the host Vp/Vs relationship. Explicit Vs affects elastic coefficients and converted travel times. Qp zero inherits Body Qp. A positive override is active even when the common body value is zero.

## Interpretation limits

These are vertical-path approximations. For each traversed body interval the attenuation exponent uses π times the reference frequency times two-way interval time divided by Qp. The wavelet bandwidth also narrows empirically. Loss adds to global Q. Two-way transmission multiplies deeper amplitudes by 1 − R² at each crossed body boundary using normal-incidence impedance reflectivity. Coda adds six seeded, decaying wavelets. Gas shadow uses the built-in gas controls. No extra gas delay is added in Custom mode.

Trace comparisons recompute the generated configuration before lateral processing. The residual includes any interaction with other selected trace effects. Spectra show the transform of each trace including the time-domain residual. The comparison is a single-bin diagnostic. It does not solve elastic wave propagation or estimate intrinsic Q from observations.
