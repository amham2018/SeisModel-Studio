# Regional Earth Modeling in SeisModel Studio v6.0.0

1. In **Survey geometry**, choose 2D or 3D, then open **Regional survey**, and choose one of 98 entries in **Bathymetry region**. Drag a selection or edit its west, south, east and north bounds in signed degrees. Apply the survey to switch the active model. The workspace uses the WGS 84 / UTM zone and hemisphere of the survey centre. A 2D line uses the selection’s mid-latitude. The 3D survey uses a UTM-aligned rectangle and existing bin spacing.
2. In **Earth model**, open **Regional horizons & interval velocities**. Enter the assigned Vp, Vs and density below the seabed. A seabed-only model is valid. Import horizon grids for the active region and order included entries from shallow to deep. Other regions’ horizons stay in the project catalogue. Each entry specifies the interval immediately below its surface. The final interval extends to the model bottom.
3. Generate a time or depth section. All active bins must have offshore coverage and valid, ordered horizons. Zoom, velocity overlays, depth-property exports and normal seismic exports use the regional earth model. Current-model prestack gathers require at least one included subsurface horizon. Their PP and PS rays use P waves in water and solid propagation below the seabed.
4. Use **Export model provenance** to retain a JSON record of survey coordinates, source metadata, transformations and interval assignments. SEG-Y files identify the regional CRS, bathymetry and datum in the textual header and include water depth in the trace headers. The paired export includes provenance in its metadata. Project files include the regional catalogue, input grids and settings, so the model can be regenerated offline in the standalone application.
5. Choose **Use synthetic model** to return to the procedural model controls. The project retains the catalogue and current geometry. Regional models use the browser's in-memory engine and chunked output exports. The direct out-of-core generator and native Node engine are available for procedural workflows.

## Bathymetry

The dropdown covers 98 offshore regions across the Atlantic and European waters, Mediterranean and Middle East, Indian Ocean, Pacific, and Southern Ocean. The Dutch North Sea uses the existing EMODnet extract. The other 97 regions use the NOAA NCEI ETOPO 2022 global relief **surface** grid. The NOAA source GeoTIFF uses WGS 84 with EGM2008 heights. The app resamples it from 60 arc seconds to 2.5 arc minutes and quantizes elevations to metres. Each regional map clips to a four-degree rectangle and keeps negative elevations connected to its default offshore survey. These gridded compilations support regional modeling at kilometre scale. Applying a deep-water survey can extend time sampling so its seabed falls within the modeled window. [NOAA source and CC0 1.0 terms](https://doi.org/10.25921/fd45-gt74)

The extracts are embedded in the standalone build. To regenerate the NOAA regions, run `python scripts/prepare-regional-catalogue.py <ETOPO_2022_v1_60s_N90W180_surface.tif>` with GDAL. The source footprints and survey names are defined in `src/data/etopo-regions.json`.

The bundled raster derives from **EMODnet Digital Bathymetry (DTM 2024)** by the EMODnet Bathymetry Consortium. EMODnet was founded by the European Commission Directorate-General for Maritime Affairs and Fisheries and is funded by the European Maritime Fisheries and Aquaculture Fund. The product includes aggregated surveys, composite and gap-fill sources. The application has no cell-level observation classification. The dataset is licensed under CC BY 4.0 and intended for modeling and visualization. [Data citation](https://doi.org/10.12770/cf51df64-56f9-4a99-b1aa-36b8d7b743a1) · [EMODnet terms](https://emodnet.ec.europa.eu/en/terms-use-emodnet-online-services-data-and-data-products) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

The extract uses the public WCS `emodnet__mean` coverage retrieved December 8, 2026. Source coordinates are EPSG:4326 and the depth reference is Lowest Astronomical Tide (LAT). The delivered raster covers 2–8°E and 51–56°N. It was resampled from 1/16 arc minute to 0.01° using nearest-neighbor sampling, then quantized to signed decimetres. Modeling uses bilinear interpolation among offshore cells. Land, missing samples and positions outside coverage cause a validation error. The extract has kilometre-scale cell spacing and cannot resolve survey-scale seabed features smaller than a cell. [WCS coverage description](https://ows.emodnet-bathymetry.eu/wcs?service=WCS&version=2.0.1&request=DescribeCoverage&coverageId=emodnet__mean)

To reproduce the extract, run `python scripts/prepare-bathymetry.py <tile-cache-directory>` with Python 3 and GDAL. The generated payload includes the SHA-256 of the decoded raster. The application code is MIT-licensed. The source terms govern the raster.

## Published horizons

After applying a geographic survey, open **Earth model → Regional horizons & interval velocities → Published horizons**. Select **Add GlobSed base of sediment** to append the published-grid estimate beneath the other included horizons. The 5 arc-minute GlobSed thickness is used as depth below the local seabed. The underlying surface is a regional estimate and its assigned Vp, Vs and density are editable starting values. [NOAA NCEI GlobSed archive and CC0 terms](https://doi.org/10.25921/xs0z-z845) · [Straume et al. (2019) methods](https://doi.org/10.1029/2018GC008115)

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
