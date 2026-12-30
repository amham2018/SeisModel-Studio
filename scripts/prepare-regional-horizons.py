"""Package regional base-of-sediment subsets from the published GlobSed_v2.nc."""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
import gzip
import hashlib
import json
import math
from pathlib import Path
import struct
import subprocess

ROOT = Path(__file__).resolve().parents[1]
NODATA = -32768


def crop(job):
    path, transform, dimensions, key, extent, survey = job
    left, dx, _, top, _, signed_dy = transform
    dy = -signed_dy
    width, height = dimensions
    w, s, e, n = extent
    # Include adjacent source cell centers for interpolation at map boundaries.
    a = max(0, math.floor((w-left)/dx)-1)
    b = min(width, math.ceil((e-left)/dx)+1)
    c = max(0, math.floor((top-n)/dy)-1)
    d = min(height, math.ceil((top-s)/dy)+1)
    nx, ny = b-a, d-c
    result = subprocess.run(["gdal_translate","-q","-of","XYZ","-srcwin",str(a),str(c),
                             str(nx),str(ny),path,"/vsistdout/"],check=True,text=True,capture_output=True)
    samples = [float(row.split()[2]) for row in result.stdout.splitlines()]
    if len(samples) != nx*ny:
        raise ValueError(f"Incomplete GlobSed crop: {key}")
    values = []
    for j in range(ny-1,-1,-1):
        values.extend(round(v) if math.isfinite(v) and .5 < v < 30000 else NODATA
                      for v in samples[j*nx:(j+1)*nx])
    x0, y0 = left+(a+.5)*dx, top-(d-.5)*dy
    def covered(x,y):
        i,j=math.floor((x-x0)/dx),math.floor((y-y0)/dy)
        return 0<=i<nx-1 and 0<=j<ny-1 and all(
            values[yy*nx+xx]>0 for yy in (j,j+1) for xx in (i,i+1))
    w,s,e,n=survey
    if not all(covered(x,y) for x in (w,(w+e)/2,e) for y in (s,(s+n)/2,n)):
        return key,None
    raw=struct.pack(f"<{len(values)}h",*values)
    return key,dict(x0=x0,y0=y0,dx=dx,dy=dy,nx=nx,ny=ny,sha256=hashlib.sha256(raw).hexdigest(),
                    payload=base64.b64encode(gzip.compress(raw,mtime=0)).decode())


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("netcdf",help="Published GlobSed_v2.nc from earthdynamics.org")
    args=parser.parse_args()
    info=json.loads(subprocess.check_output(["gdalinfo","-json",args.netcdf],text=True))
    if info["size"]!=[4321,2161] or not math.isclose(info["geoTransform"][1],1/12):
        parser.error("Expected the native 5-arc-minute GlobSed_v2 grid.")
    regional=(ROOT/"src/data/etopo-2022-regions.js").read_text()
    areas=json.loads(regional.split("const etopoRegions = ",1)[1].strip().removesuffix(";"))
    areas["dutch-north-sea"]=dict(extent=[2,51,8,56],survey=[4.02,53.02,4.08,53.06])
    jobs=[(args.netcdf,info["geoTransform"],info["size"],key,a["extent"],a["survey"])
          for key,a in areas.items()]
    with ThreadPoolExecutor(max_workers=4) as pool:
        results=dict(pool.map(crop,jobs))
    lines=[json.dumps(k)+":"+json.dumps(v,separators=(",",":")) for k,v in results.items() if v]
    target=ROOT/"src/data/globsed-regions.js"
    target.write_text("// Straume et al. GlobSed_v2.nc. NCEI accession 0305030, CC0 1.0. See docs/regional.md.\n"
                      "const globSedRegions = {\n"+",\n".join(lines)+"\n};\n")
    print(f"Wrote {len(lines)} GlobSed subsets. Unsupported at the default survey: "
          +", ".join(k for k,v in results.items() if not v))


if __name__ == "__main__":
    main()
