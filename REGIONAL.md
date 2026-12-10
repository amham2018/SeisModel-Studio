# Regional Earth Modeling in SeisModel Studio

Choose **Regional modeling** at the top of the app. The first visit opens a 2D Santos Basin starter with 100 m bins, published NOAA ETOPO bathymetry, a GlobSed base-of-sediment estimate, editable interval properties and a 30 Hz Ricker wavelet sampled at 2 ms. Live updates generate the starter and rerun the model after settings change. Apply a new survey and seabed to use a different area. Turn off **Live updates** to run manually. **Inspired models** opens the procedural workflow and keeps the regional draft available when you return.

1. **Survey.** Pick an offshore region and use its default survey area or drag a new box. Open **Edit coordinates** to enter exact bounds. New 2D lines run from the northwest to the southeast corner of the selected area. Set 2D or 3D and bin spacing, then select **Apply survey and choose seabed**. The model uses the WGS 84 UTM zone and hemisphere of the survey centre.
2. **Seabed.** Apply published bathymetry for the selected region or assign a constant modeled depth in metres below its datum. The published map supplies the offshore coverage mask for both choices. A constant seabed is marked as user-assigned in provenance.
3. **Horizons.** Add the estimated GlobSed base of sediment, import depth or two-way time grids, or continue with the seabed alone. Include and order horizons from shallow to deep. Other regions’ entries stay in the project catalogue.
4. **Properties.** Set Vp, Vs and density below the seabed and each included horizon. The last interval extends to the bottom of the model.
5. **Synthetics.** Select **Check model** to validate the current setup before generating traces. For each bounded interval, review the minimum, mean and maximum vertical thickness across active bins and the normal-incidence acoustic reflection coefficient at its base. This coefficient uses the assigned impedance contrast and is independent of wavelet shaping or elastic effects. Then select **Create synthetics**. Generation checks offshore coverage and horizon order at every active bin before allocating the seismic volume. The Synthetics step reports the sampled water-depth range and latest primary two-way time. Time output automatically extends when needed to include all primary arrivals and the nominal wavelet tail. Later events introduced by optional effects can require a longer window. **Export & project** contains seismic, interval-property, provenance and project exports. Regional projects reopen in the dedicated workflow for review.

## Bathymetry

The dropdown covers 98 offshore regions across the Atlantic and European waters, Mediterranean and Middle East, Indian Ocean, Pacific, and Southern Ocean. The Dutch North Sea uses the existing EMODnet extract. The other 97 regions use the NOAA NCEI ETOPO 2022 global relief **surface** grid. The NOAA source GeoTIFF uses WGS 84 with EGM2008 heights. The app resamples it from 60 arc seconds to 2.5 arc minutes and quantizes elevations to metres. Each regional map clips to a four-degree rectangle and keeps negative elevations connected to its default offshore survey. These gridded compilations support regional modeling at kilometre scale. Applying a deep-water survey can extend time sampling so its seabed falls within the modeled window. [NOAA source and CC0 1.0 terms](https://doi.org/10.25921/fd45-gt74)

The extracts are embedded in the standalone build. To regenerate the NOAA regions, run `python scripts/prepare-regional-catalogue.py <ETOPO_2022_v1_60s_N90W180_surface.tif>` with GDAL. The source footprints and survey names are defined in `src/data/etopo-regions.json`.

The bundled raster derives from **EMODnet Digital Bathymetry (DTM 2024)** by the EMODnet Bathymetry Consortium. EMODnet was founded by the European Commission Directorate-General for Maritime Affairs and Fisheries and is funded by the European Maritime Fisheries and Aquaculture Fund. The product includes aggregated surveys, composite and gap-fill sources. The application has no cell-level observation classification. The dataset is licensed under CC BY 4.0 and intended for modeling and visualization. [Data citation](https://doi.org/10.12770/cf51df64-56f9-4a99-b1aa-36b8d7b743a1) · [EMODnet terms](https://emodnet.ec.europa.eu/en/terms-use-emodnet-online-services-data-and-data-products) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

The extract uses the public WCS `emodnet__mean` coverage retrieved December 8, 2026. Source coordinates are EPSG:4326 and the depth reference is Lowest Astronomical Tide (LAT). The delivered raster covers 2–8°E and 51–56°N. It was resampled from 1/16 arc minute to 0.01° using nearest-neighbor sampling, then quantized to signed decimetres. Modeling uses bilinear interpolation among offshore cells. Land, missing samples and positions outside coverage cause a validation error. The extract has kilometre-scale cell spacing and cannot resolve survey-scale seabed features smaller than a cell. [WCS coverage description](https://ows.emodnet-bathymetry.eu/wcs?service=WCS&version=2.0.1&request=DescribeCoverage&coverageId=emodnet__mean)

To reproduce the extract, run `python scripts/prepare-bathymetry.py <tile-cache-directory>` with Python 3 and GDAL. The generated payload includes the SHA-256 of the decoded raster. The application code is MIT-licensed. The source terms govern the raster.

## Published horizons

After inserting a seabed, open **Horizons → Published horizons**. Select **Add GlobSed base of sediment** to append the published-grid estimate beneath the other included horizons. The 5 arc-minute GlobSed thickness is used as depth below the local seabed. The underlying surface is a regional estimate and its assigned Vp, Vs and density are editable starting values. [NOAA NCEI GlobSed archive and CC0 terms](https://doi.org/10.25921/xs0z-z845) · [Straume et al. (2019) methods](https://doi.org/10.1029/2018GC008115)

The bundle provides subsets in 97 regions. The Irish Sea default footprint has incomplete source coverage. Custom survey boxes must have valid source cells at every modeled bin, and crossings cause validation to fail. Imported project horizons keep their previous inclusion state and stratigraphic order until you add or change an entry.

To regenerate the bundled subsets with GDAL, download the authors’ `GlobSed_v2.nc` linked from the NOAA archive’s associated resources and run `python scripts/prepare-regional-horizons.py GlobSed_v2.nc`. Native cells are cropped, rounded to metres, and stored with a source subset checksum. [GlobSed authors’ distribution](https://www.earthdynamics.org/page5.html)

## Horizon imports

The **Download synthetic example** button supplies a complete JSON file with synthetic values over the default offshore selection. Imported values retain their declared classification. For example, TNO DGM-deep maps are interpreted geological model surfaces, including time-to-depth conversion and well ties. The app links to the published catalogue and the horizon files stay under their published or user-supplied terms. [TNO/NLOG DGM-deep v5 horizon downloads](https://www.nlog.nl/en/dgm-deep-v5-and-offshore) · [Model and methods](https://www.nlog.nl/en/details-dgm-deep-v5)

Provide these fields in each horizon:

- `name` is a unique catalogue name.
- `crs` is `EPSG:4326` (X longitude and Y latitude in degrees), a WGS 84 UTM CRS (EPSG:32601–32660 or EPSG:32701–32760, with X easting and Y northing in metres).
- `reference` is `LAT-depth` (positive down from LAT), `below-seabed` (positive depth beneath the local seabed) or `LAT-TWT` (two-way time from LAT, including water). NOAA regions use `EGM2008-depth` or `EGM2008-TWT` for absolute references.
- `unit` is `m` or `ft` for depth, or `s` or `ms` for time. Time grids are converted to depth using the assigned Vp of each interval and retain their original domain and units in provenance.
- `source` contains `kind` (`interpreted`, `estimated`, `synthetic` or `unspecified`), `provider`, `reference` (citation, DOI or URL), `license` and `processing`.
- `grid` contains `x0` and `y0` at the southwestern sample center, positive `dx` and `dy`, integer `nx` and `ny`, and a flat `values` array. X advances fastest and rows advance northward. Use JSON `null` for missing pixels.
- `below` contains `[Vp, Vs, density]` in m/s, m/s and g/cm³. For finite positive bulk modulus, Vs must be less than Vp × √¾.

For an unpacked ArcGIS ASCII or ZMAP raster, run `python scripts/import-regional-horizon.py --help`. The GDAL converter crops and reprojects to a regular EPSG:4326 grid and records the source CRS, source vertical reference and processing. Check the publisher’s CRS, coordinate and vertical conventions before import. Prepare and document a vertical transformation whenever the grid datum differs from the selected regional bathymetry. A constant offset is appropriate only if independently supported for the selected area. Allow coverage beyond the survey edges for bilinear interpolation.

Each imported grid is limited to 100,000 nodes and 4 MiB. A project can catalogue up to 12 horizons. Missing coverage and crossing horizons fail generation with the offending horizon named and the previous model retained. The interval velocities and density are user assignments, and the modeled seismic is a synthetic output.
