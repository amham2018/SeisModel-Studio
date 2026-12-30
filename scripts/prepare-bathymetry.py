"""Prepare the bundled EMODnet 2024 subset using GDAL and Python 3."""
import base64
import gzip
import hashlib
from pathlib import Path
import struct
import subprocess
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlencode

SERVICE = "https://ows.emodnet-bathymetry.eu/wcs"
BOUNDS = (2, 51, 8, 56)
WEST, SOUTH, EAST, NORTH = BOUNDS
WIDTH, HEIGHT = 600, 500
ROOT = Path(__file__).resolve().parents[1]


def fetch(tile):
    lon, lat = tile
    path = destination / f"{lat}-{lon}.tif"
    if not path.exists():
        params = [
            ("service", "WCS"), ("version", "2.0.1"), ("request", "GetCoverage"),
            ("coverageId", "emodnet__mean"), ("subset", f"Lat({lat},{lat + 1})"),
            ("subset", f"Long({lon},{lon + 1})"), ("format", "image/tiff"),
        ]
        with urllib.request.urlopen(f"{SERVICE}?{urlencode(params)}", timeout=45) as response:
            data = response.read()
        if data[:4] not in (b"MM\x00*", b"II*\x00"):
            raise ValueError(f"Expected GeoTIFF for {tile}")
        path.write_bytes(data)
    return path


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tile_cache", type=Path, help="Directory for the 30 source GeoTIFFs")
    destination = parser.parse_args().tile_cache.resolve()
    destination.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=5) as pool:
        tiles = list(pool.map(fetch, ((x, y) for y in range(SOUTH, NORTH) for x in range(WEST, EAST))))
    with tempfile.TemporaryDirectory() as tmp:
        vrt = Path(tmp) / "mosaic.vrt"
        xyz = Path(tmp) / "subset.xyz"
        subprocess.run(["gdalbuildvrt", "-q", str(vrt), *map(str, tiles)], check=True)
        subprocess.run(
            ["gdal_translate", "-q", "-of", "XYZ", "-r", "nearest", "-outsize",
             str(WIDTH), str(HEIGHT), str(vrt), str(xyz)], check=True
        )
        rows = [[] for _ in range(HEIGHT)]
        with xyz.open() as points:
            for index, line in enumerate(points):
                z = float(line.split()[2])
                # Quantize elevations in metres to signed decimetres. Values outside
                # coastal terrain range include invalid source pixels.
                rows[index // WIDTH].append(round(z * 10) if -1000 < z < 1000 else -32768)
        if not all(len(row) == WIDTH for row in rows):
            raise ValueError("Unexpected subset dimensions")
        raw = b"".join(struct.pack(f"<{WIDTH}h", *row) for row in reversed(rows))
        encoded = base64.b64encode(gzip.compress(raw, mtime=0)).decode()
        payload = "\n".join(encoded[i:i+120] for i in range(0, len(encoded), 120))
        target = ROOT / "src/data/emodnet-2024.js"
        target.write_text(
            "// EMODnet Bathymetry Consortium, DTM 2024. CC BY 4.0. See docs/regional.md.\n"
            f"// SHA-256 of the uncompressed signed decimetres: {hashlib.sha256(raw).hexdigest()}\n"
            f"const regionalBathymetryPayload = `\n{payload}\n`;\n"
        )
        print(f"Wrote {target} ({len(raw)} raster bytes; {len(encoded)} base64 characters)")
