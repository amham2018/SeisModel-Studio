"""Bundle public NLOG DGM-deep v5 grids for the Dutch North Sea using GDAL.

Place the NLOG ArcGIS ZIPs and the PROJ CDN nl_nsgi_nlgeo2018.tif and
nl_nsgi_nllat2018.tif files in the input folder. See REGIONAL.md for sources.
"""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
import shutil
import tempfile
import zipfile

import numpy as np
from osgeo import gdal


SURFACES = [
    (1, "NU", "Base Upper North Sea Group", [2200, 1100, 2.15]),
    (2, "NLNM", "Base North Sea Supergroup", [2700, 1450, 2.25]),
    (3, "CK", "Base Chalk Group", [3000, 1650, 2.35]),
    (4, "KN", "Base Rijnland Group", [3200, 1750, 2.40]),
    (5, "S", "Base Nedersaksen and Schieland Groups", [3450, 1900, 2.45]),
    (6, "ATPO", "Base Posidonia Shale Formation", [3450, 1900, 2.45]),
    (7, "AT", "Base Altena Group", [3700, 2100, 2.50]),
    (8, "RN", "Base Upper Germanic Triassic Group", [3900, 2200, 2.55]),
    (9, "RB", "Base Lower Germanic Triassic Group", [4150, 2300, 2.60]),
    (10, "Top_ZE", "Top Zechstein Group", [4500, 2500, 2.55]),
    (10, "ZE", "Base Zechstein Group", [4550, 2550, 2.65]),
    (11, "RO", "Base Upper Rotliegend Group", [4950, 2800, 2.70]),
]
BOUNDS = (2, 51, 8, 56)
NX, NY = 300, 250
NODATA = -32768


def warp(path, crs):
    dataset = gdal.Warp(
        "", str(path), format="MEM", srcSRS=crs, dstSRS="EPSG:4326",
        outputBounds=BOUNDS, width=NX, height=NY, resampleAlg="bilinear",
        outputType=gdal.GDT_Float32, dstNodata=NODATA,
    )
    return dataset.ReadAsArray()[::-1].astype(np.float64)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inputs", type=Path)
    parser.add_argument("--output", type=Path, default=Path("src/data/dgm-v5-horizons.js"))
    args = parser.parse_args()
    gdal.UseExceptions()
    # Use the difference of the two separations from the same ETRF2000 ellipsoid.
    nap = warp(args.inputs / "nl_nsgi_nlgeo2018.tif", "EPSG:4258")
    lat = warp(args.inputs / "nl_nsgi_nllat2018.tif", "EPSG:4258")
    offsets = np.where((nap != NODATA) & (lat != NODATA), lat - nap, np.nan)
    output = {}
    with tempfile.TemporaryDirectory() as directory:
        for number, code, name, below in SURFACES:
            archives = [path for path in args.inputs.glob(f"{number}-*_dgmdeep5_*.zip")
                        if path.stem.endswith(("_arc", "_asc"))]
            if len(archives) != 1:
                raise ValueError(f"Expected exactly one ArcGIS archive for {code}; found {len(archives)}")
            archive, = archives
            with zipfile.ZipFile(archive) as source:
                pattern = rf"{code}_tvd_on_offshore_clipped_DGM50_ED50_UTM31\.asc"
                member, = [n for n in source.namelist() if re.fullmatch(pattern, Path(n).name, re.I)]
                raster = Path(directory) / Path(member).name
                with source.open(member) as reader, raster.open("wb") as writer:
                    shutil.copyfileobj(reader, writer)
            nap_height = warp(raster, "EPSG:23031")
            raster.unlink()
            depth = np.rint(-nap_height + offsets)
            valid = (nap_height != NODATA) & (depth > 0) & (depth <= 30000)
            if not valid.any():
                raise ValueError(f"{code} has no samples with a valid LAT conversion")
            packed = np.where(valid, depth, NODATA).astype("<i2").tobytes()
            output[code] = dict(name=name, below=below, archive=archive.name, member=member,
                                sha256=hashlib.sha256(packed).hexdigest(),
                                payload=base64.b64encode(gzip.compress(packed, mtime=0)).decode())
            print(f"{code}: {valid.sum():,} valid LAT depth nodes")
    args.output.write_text("const regionalDgmHorizons = " + json.dumps(output, ensure_ascii=False, indent=2) + ";\n")


if __name__ == "__main__":
    main()
