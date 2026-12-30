"""Build compact survey maps from NOAA's ETOPO 2022 60-arc-second surface GeoTIFF."""
import argparse
import base64
from collections import deque
from concurrent.futures import ThreadPoolExecutor
import gzip
import hashlib
import json
import math
from pathlib import Path
import struct
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SIZE = 96
NO_DATA = -32768
RADIUS = 2


def prepare(job):
    source, group, (key, name, lon, lat) = job
    w, s, e, n = lon-RADIUS, lat-RADIUS, lon+RADIUS, lat+RADIUS
    if not (-180 <= w < e <= 180 and -80 <= s < n <= 84):
        raise ValueError(f"{name} falls outside the catalogue's projected coverage")
    result = subprocess.run(
        ["gdal_translate", "-q", "-of", "XYZ", "-projwin", str(w), str(n), str(e), str(s),
         "-outsize", str(SIZE), str(SIZE), "-r", "nearest", source, "/vsistdout/"],
        check=True, text=True, capture_output=True
    )
    lines = result.stdout.splitlines()
    rows = [[float(line.split()[2]) for line in lines[i:i+SIZE]]
            for i in range(0, SIZE*SIZE, SIZE)]
    if len(rows[-1]) != SIZE:
        raise ValueError(f"Incomplete elevation tile for {name}")
    step = (e-w)/SIZE
    values = [round(v) if math.isfinite(v) and -12000 < v < 10000 else NO_DATA
              for row in reversed(rows) for v in row]

    def underwater(i):
        return NO_DATA < values[i] < 0

    def valid_seed(i):
        x, y = i%SIZE, i//SIZE
        return 2 <= x < SIZE-2 and 2 <= y < SIZE-2 and all(
            underwater((y+dy)*SIZE+x+dx) for dy in range(-2,3) for dx in range(-2,3))
    seeds = [i for i in range(SIZE*SIZE) if valid_seed(i)]
    if not seeds:
        raise ValueError(f"No offshore default survey for {name}")
    seed = min(seeds, key=lambda i:(i%SIZE+.5-SIZE/2)**2 + (i//SIZE+.5-SIZE/2)**2)
    # Keep the component connected to the offshore survey. Negative inland
    # depressions (and any water masked by the source) are excluded.
    ocean, queue = {seed}, deque([seed])
    while queue:
        i = queue.popleft()
        x, y = i%SIZE, i//SIZE
        for xx, yy in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
            j = yy*SIZE+xx
            if 0 <= xx < SIZE and 0 <= yy < SIZE and j not in ocean and underwater(j):
                ocean.add(j)
                queue.append(j)
    values = [v if v >= 0 or i in ocean else NO_DATA for i,v in enumerate(values)]
    x, y = w + (seed%SIZE+.5)*step, s + (seed//SIZE+.5)*step
    raw = struct.pack(f"<{len(values)}h", *values)
    return key, dict(name=name, group=group, extent=[w,s,e,n], nx=SIZE, ny=SIZE,
                     survey=[round(a,4) for a in (x-.035,y-.025,x+.035,y+.025)],
                     sha256=hashlib.sha256(raw).hexdigest(),
                     payload=base64.b64encode(gzip.compress(raw,mtime=0)).decode())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("surface_geotiff", help="ETOPO_2022_v1_60s_N90W180_surface.tif")
    args = parser.parse_args()
    metadata = json.loads(subprocess.check_output(["gdalinfo","-json",args.surface_geotiff],text=True))
    if metadata["size"] != [21600,10800] or "EGM2008" not in metadata["coordinateSystem"]["wkt"]:
        parser.error("Use the native NOAA ETOPO 2022 60-arc-second EGM2008 surface GeoTIFF.")
    groups = json.loads((ROOT/"src/data/etopo-regions.json").read_text())
    jobs = [(args.surface_geotiff, group, entry) for group, entries in groups.items() for entry in entries]
    with ThreadPoolExecutor(max_workers=4) as pool:
        tiles = dict(pool.map(prepare, jobs))
    target = ROOT/"src/data/etopo-2022-regions.js"
    entries = [json.dumps(key)+":"+json.dumps(tile,ensure_ascii=False,separators=(",",":")) for key,tile in tiles.items()]
    target.write_text("// NOAA NCEI ETOPO 2022, CC0 1.0. See docs/regional.md.\n"
                      "const etopoRegions = {\n"+",\n".join(entries)+"\n};\n")
    print(f"Wrote {len(tiles)} ETOPO survey regions ({target.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
