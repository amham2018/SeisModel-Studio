"""Reference seismograms from SPECFEM2D (spectral elements) for the cases in cases.json.

Usage: python specfem.py SPECFEM2D_DIR WORK_DIR CASE
Writes reference/CASE.json. The mesh is wide enough that its edges cannot affect the record.
"""
import json, math, re, shutil, subprocess, sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
WIDTH, SIZE, DT, OFFSETS, SAMPLE = 8000, 20, 4e-4, range(200, 1201, 200), 0.004


def main():
    root, work, name = Path(sys.argv[1]), Path(sys.argv[2]) / sys.argv[3], sys.argv[3]
    case = json.loads((HERE / "cases.json").read_text())[name]
    shutil.rmtree(work, ignore_errors=True)
    (work / "DATA").mkdir(parents=True)
    (work / "OUTPUT_FILES").mkdir()
    layers, depth, source = case["layers"], case["layers"][-1][0], case["source"]
    par = (root / "DATA/Par_file").read_text()

    def put(key, value):
        nonlocal par
        par, count = re.subn(rf"^({key}\s*=\s*)\S+", lambda m: m[1] + str(value), par, flags=re.M)
        assert count, key

    # Interfaces, listed from the bottom up. Height is measured from the base of the model.
    fold = case.get("fold", {"interface": None})
    text = [str(len(layers) + 1), f"2\n0 0\n{WIDTH} 0"]
    for i in reversed(range(len(layers))):
        top = layers[i - 1][0] if i else 0
        if i - 1 == fold["interface"]:
            xs = np.arange(0, WIDTH + 1, 20)
            text.append(f"{len(xs)}\n" + "\n".join(f"{x} {depth - top + fold['height'] * math.cos(2 * math.pi * x / fold['length']):.6f}" for x in xs))
        else:
            text.append(f"2\n0 {depth - top}\n{WIDTH} {depth - top}")
    counts = [round((layers[i][0] - (layers[i - 1][0] if i else 0)) / SIZE) for i in reversed(range(len(layers)))]
    (work / "DATA/interfaces.dat").write_text("\n".join(text + [str(n) for n in counts]) + "\n")
    models, regions, row = [], [], 1
    for k, i in enumerate(reversed(range(len(layers)))):
        _, vp, vs, rho, eps, delta, dip, qp, qs = (layers[i] + [0, 0, 0])[:9]
        if eps or delta:
            c33, c55 = rho * vp**2, rho * vs**2
            c11, c13 = c33 * (1 + 2 * eps), math.sqrt(2 * delta * c33 * (c33 - c55) + (c33 - c55) ** 2) - c55
            # Rotate the symmetry axis. Beds deepen with x for a positive dip, and z points up here.
            a = -math.radians(dip)
            c, s = math.cos(a), math.sin(a)
            r = np.array([[c * c, s * s, c * s], [s * s, c * c, -c * s], [-2 * c * s, 2 * c * s, c * c - s * s]])
            t = r.T @ np.array([[c11, c13, 0], [c13, c33, 0], [0, 0, c55]]) @ r
            models.append(f"{k+1} 2 {rho}.d0 {t[0,0]} {t[0,1]} {t[0,2]} {t[1,1]} {t[1,2]} {t[2,2]} {c13} {c13} 0 0 9999 9999")
        else:
            # In two dimensions the bulk modulus is the P modulus less the shear modulus.
            p, m = vp**2, vs**2
            bulk = (p - m) / (p / qp - m / qs) if qp else 9999
            models.append(f"{k+1} 1 {rho}.d0 {vp}.d0 {vs}.d0 0 0 {bulk} {qs or 9999} 0 0 0 0 0 0")
        regions.append(f"1 {WIDTH // SIZE} {row} {row + counts[k] - 1} {k+1}")
        row += counts[k]
    par = re.sub(r"(?m)^\d+ [12] .*\n", "", par)
    par = re.sub(r"(?m)^(nbmodels\s*=\s*)\d+(.*)$", lambda m: f"{m[1]}{len(models)}{m[2]}\n" + "\n".join(models), par)
    par = re.sub(r"(?m)^\d+ \d+\s+\d+ \d+ \d+\s*\n", "", par)
    par = re.sub(r"(?m)^(nbregions\s*=\s*)\d+(.*)$", lambda m: f"{m[1]}{len(regions)}{m[2]}\n" + "\n".join(regions), par)
    fields = [f for r in case["receivers"] for f in r["fields"]]
    for key, value in dict(NSTEP=round((case["record"] + 0.2) / DT), DT=f"{DT}d0", interfacesfile="interfaces.dat", xmax=f"{WIDTH}.d0", nx=WIDTH // SIZE,
                           PML_BOUNDARY_CONDITIONS=".false.", STACEY_ABSORBING_CONDITIONS=".true.", seismotype="2,4" if "p" in fields else 2, use_existing_STATIONS=".true.",
                           ATTENUATION_VISCOELASTIC=".true." if any(l[7:] for l in layers) else ".false.", READ_VELOCITIES_AT_f0=".true." if any(l[7:] for l in layers) else ".false.",
                           save_binary_seismograms_single=".false.", output_color_image=".false.", output_postscript_snapshot=".false.", NTSTEP_BETWEEN_OUTPUT_INFO=1000,
                           NTSTEP_BETWEEN_OUTPUT_IMAGES=100000).items():
        put(key, value)
    (work / "DATA/Par_file").write_text(par)
    src = (root / "DATA/SOURCE").read_text()
    force = source["type"] == "force"
    k = next(i for i, l in enumerate(layers) if source["z"] < l[0])
    # The explosion amplitude is Vp squared, which gives p = 1/(2 pi) * integral of w(t - r cosh(u) / Vp) du.
    # An angle of 180 degrees points the force down. A Gaussian source gives Ricker pressure in water.
    for key, value in dict(source_surf=".true." if source["z"] == 0 else ".false.", xs=source["x"], zs=depth - source["z"], source_type=1, time_function_type=1 if force else 3,
                           f0=case["freq"], anglesource=180, factor="1.d0" if force else f"{layers[k][1]**2}.d0").items():
        src, count = re.subn(rf"^({key}\s*=\s*)\S+", lambda m: m[1] + str(value), src, flags=re.M)
        assert count, key
    (work / "DATA/SOURCE").write_text(src)
    stations = [(f"R{r}{i:02d}", source["x"] + x, depth - rec["z"]) for r, rec in enumerate(case["receivers"]) for i, x in enumerate(OFFSETS)]
    (work / "DATA/STATIONS").write_text("".join(f"{s} AA {x} {z} 0.0 0.0\n" for s, x, z in stations))
    for program in ("xmeshfem2D", "xspecfem2D"):
        with open(work / f"{program}.log", "w") as log:
            subprocess.run([str((root / "bin" / program).resolve())], cwd=work, stdout=log, stderr=log, check=True)
    times = np.arange(0, case["record"] + 1e-9, SAMPLE)
    out = {"case": name, "code": "SPECFEM2D " + (root / "VERSION").read_text().strip(), "sample": SAMPLE, "offsets": list(OFFSETS), "traces": {}}
    for r, rec in enumerate(case["receivers"]):
        for field in rec["fields"]:
            end = {"vz": "BXZ.semv", "vx": "BXX.semv", "p": "PRE.semp"}[field]
            # Vertical velocity is positive downwards in the app and upwards in SPECFEM2D.
            sign = -1 if field == "vz" else 1
            rows = []
            for i, _ in enumerate(OFFSETS):
                t, v = np.loadtxt(work / f"OUTPUT_FILES/AA.R{r}{i:02d}.{end}", unpack=True)
                rows.append(sign * np.interp(times, t, v))
            rows = np.array(rows)
            out["traces"][f"{rec['name']} {field}"] = [[float(f"{v:.5g}") for v in row] for row in rows]
    (HERE / "reference").mkdir(exist_ok=True)
    (HERE / f"reference/{name}.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")


main()
