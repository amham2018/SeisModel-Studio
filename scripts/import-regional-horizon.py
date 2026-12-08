"""Convert a cropped public or local depth/time raster into a Studio horizon file."""
import argparse
import json
import math
from pathlib import Path
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("raster", help="Unpacked raster readable by GDAL, such as ESRI ASCII or ZMAP")
parser.add_argument("output", type=Path)
parser.add_argument("--source-crs", required=True, help="Source CRS as stated by the publisher")
parser.add_argument("--bounds", type=float, nargs=4, required=True, metavar=("W", "S", "E", "N"))
parser.add_argument("--size", type=int, nargs=2, default=(101, 101), metavar=("NX", "NY"))
parser.add_argument("--name", required=True)
parser.add_argument("--provider", required=True)
parser.add_argument("--citation", required=True)
parser.add_argument("--license", required=True)
parser.add_argument("--classification", choices=("interpreted", "estimated", "synthetic", "unspecified"), required=True)
parser.add_argument("--source-vertical", required=True, help="Source vertical datum, sign and unit as supplied")
parser.add_argument("--processing", required=True, help="Describe preparation and any datum transformation")
parser.add_argument("--reference", choices=("LAT-depth", "below-seabed", "LAT-TWT", "EGM2008-depth", "EGM2008-TWT"), required=True)
parser.add_argument("--unit", choices=("m", "ft", "s", "ms"), required=True)
parser.add_argument("--vertical-scale", type=float, default=1, help="E.g. -1 for negative-down depth")
parser.add_argument("--vertical-offset", type=float, default=0, help="Add this value after scaling, in output units")
parser.add_argument("--below", type=float, nargs=3, required=True, metavar=("VP", "VS", "RHO"))
args = parser.parse_args()
west, south, east, north = args.bounds
nx, ny = args.size
if not (-180 <= west < east <= 180 and -80 <= south < north <= 84 and nx >= 2 and ny >= 2 and nx*ny <= 100000):
    parser.error("Crop within UTM coverage (80°S to 84°N) and request a grid between 2×2 and 100,000 nodes.")
if not all(map(math.isfinite, (args.vertical_scale, args.vertical_offset))) or args.vertical_scale == 0:
    parser.error("Use finite vertical conversion factors and a nonzero scale.")
if args.unit not in (("s", "ms") if args.reference.endswith("-TWT") else ("m", "ft")):
    parser.error("Choose units compatible with the target vertical reference.")
nodata = -9999999.0
with tempfile.TemporaryDirectory() as tmp:
    raster = Path(tmp) / "warped.tif"
    points = Path(tmp) / "warped.xyz"
    subprocess.run([
        "gdalwarp", "-q", "-s_srs", args.source_crs, "-t_srs", "EPSG:4326",
        "-te", *map(str, args.bounds), "-ts", str(nx), str(ny), "-r", "bilinear",
        "-ot", "Float32", "-dstnodata", str(nodata), args.raster, str(raster)
    ], check=True)
    subprocess.run(["gdal_translate", "-q", "-of", "XYZ", str(raster), str(points)], check=True)
    rows = [[] for _ in range(ny)]
    with points.open() as source:
        for i, line in enumerate(source):
            value = float(line.split()[2])
            rows[ny-1-i//nx].append(
                None if not math.isfinite(value) or value == nodata else value * args.vertical_scale + args.vertical_offset
            )
values = [value for row in rows for value in row]
if len(values) != nx*ny or all(value is None for value in values):
    parser.error("No usable samples in the requested grid.")
if any(value is not None and value <= 0 for value in values):
    parser.error("The selected vertical conversion leaves non-positive depths or times.")
dx, dy = (east-west)/nx, (north-south)/ny
horizon = {
    "name": args.name, "crs": "EPSG:4326", "reference": args.reference, "unit": args.unit, "below": args.below,
    "source": {
        "kind": args.classification, "provider": args.provider, "reference": args.citation, "license": args.license,
        "processing": (f"Source: {args.source_crs}, {args.source_vertical}. {args.processing} "
                       f"GDAL bilinear warp. Applied scale {args.vertical_scale:g} and offset {args.vertical_offset:g}.")
    },
    "grid": {"x0": west+dx/2, "y0": south+dy/2, "dx": dx, "dy": dy, "nx": nx, "ny": ny, "values": values}
}
args.output.write_text(json.dumps(horizon, indent=2, allow_nan=False) + "\n", encoding="utf-8")
