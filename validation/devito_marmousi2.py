"""Reference seismograms on a window of Marmousi2 from Devito, on a finer grid than the app uses.

Usage: python devito_marmousi2.py acoustic|elastic
Writes reference/marmousi2-KIND.json. Needs devito and numpy.
"""
import base64, gzip, json, math, re, sys
from pathlib import Path
import numpy as np
import devito
from devito import Eq, Function, Grid, Operator, SparseTimeFunction, TimeFunction, TimeDimension

HERE = Path(__file__).resolve().parent
NX, NZ, CELL, H, PAD, LAYER = 1701, 351, 10, 3.0, 800, 200


def grids():
    def unpack(text):
        raw = np.frombuffer(gzip.decompress(base64.b64decode(re.sub(r"\s", "", text))), "<u2").reshape(NX, NZ)
        return (np.cumsum(raw.astype(np.uint64), axis=0) & 65535).astype(float)

    vp = unpack(re.search(r"`([^`]+)`", (HERE / "../src/data/marmousi2-vp.js").read_text())[1])
    text = (HERE / "../src/data/marmousi2-elastic.js").read_text()
    return [vp] + [unpack(re.search(rf'\b{k}: "([^"]+)"', text)[1]) for k in ("vs", "rho")]


def main():
    kind = sys.argv[1]
    case = json.loads((HERE / "marmousi2.json").read_text())
    run, elastic = case[kind], kind == "elastic"
    vp, vs, rho = grids()
    # A seabed half-way between nodes is represented exactly.
    dz = case["seabed"] / (round(case["seabed"] / H) + 0.5)
    # Free surface: the medium is mirrored above z = 0 and an image source of opposite sign is added.
    # Pressure is then exactly zero on the water surface, with no absorbing layer near the survey.
    top = round((case["depth"] + PAD) / dz)
    shape = (round((case["width"] + 2 * PAD) / H) + 1, 2 * top + 1)
    x = np.clip(np.rint((case["x0"] - PAD + np.arange(shape[0]) * H) / CELL).astype(int), 0, NX - 1)

    def average(field, shift, harmonic):
        """Mean of eight samples per cell around nodes, or around half nodes with shift 0.5."""
        total = 0
        for q in range(8):
            z = np.abs(np.arange(shape[1]) - top + shift + (q - 3.5) / 8) * dz
            values = field[x][:, np.clip(np.floor(z / CELL + 1e-9), 0, NZ - 1).astype(int)]
            with np.errstate(divide="ignore"):
                total = total + (1 / values if harmonic else values) / 8
        return 1 / total if harmonic else total

    m, s = rho * vp**2, rho * vs**2 if elastic else 0 * rho
    lam = m - 2 * s
    c33 = average(m, 0, True)
    c13 = c33 * average(lam / m, 0, False)
    c11 = average(m - lam**2 / m, 0, False) + c13**2 / c33
    grid = Grid(shape=shape, extent=((shape[0] - 1) * H, (shape[1] - 1) * dz), origin=(-PAD, -top * dz), dtype=np.float32)
    X, Z = grid.dimensions
    dt = 0.85 / (vp.max() * 1.2863 * math.hypot(1 / H, 1 / dz))
    delay = 1.5 / run["freq"]
    steps = math.ceil((case["record"] + delay) / dt) + 2

    def parameter(name, values, staggered=None):
        f = Function(name=name, grid=grid, space_order=8, staggered=staggered) if staggered else Function(name=name, grid=grid, space_order=8)
        f.data_with_halo[:] = np.pad(values, [(h.left, h.right) for h in f._size_halo], mode="edge")
        return f

    def mean_x(a):
        return (a + np.roll(a, -1, 0)) / 2

    bx = parameter("bx", 1 / mean_x(average(rho, 0, False)), X)
    bz = parameter("bz", 1 / average(rho, 0.5, False), Z)
    C11, C13, C33 = parameter("c11", c11), parameter("c13", c13), parameter("c33", c33)
    edge = np.ones(shape)
    for axis, n in enumerate(shape):
        i = np.arange(n)
        u = np.clip((LAYER - np.minimum(i, n - 1 - i)) / LAYER, 0, 1)
        edge *= np.exp(-0.02 * u**2).reshape([-1, 1] if axis == 0 else [1, -1])
    damp = parameter("damp", edge)
    field = lambda name, staggered=None: TimeFunction(name=name, grid=grid, space_order=8, time_order=1, **({"staggered": staggered} if staggered else {}))
    u, w, a, b = field("u", X), field("w", Z), field("a"), field("b")
    if elastic:
        with np.errstate(divide="ignore"):
            shear = average(s, 0.5, True)
            shear = np.where((shear > 0) & (np.roll(shear, -1, 0) > 0), 2 / (1 / np.maximum(shear, 1e-9) + 1 / np.maximum(np.roll(shear, -1, 0), 1e-9)), 0)
        C55, t = parameter("c55", shear, (X, Z)), field("t", (X, Z))
        tx, tz = t.dx, t.dy
    else:
        tx = tz = 0
    motion = [Eq(u.forward, damp * (u + dt * bx * (a.dx + tz))), Eq(w.forward, damp * (w + dt * bz * (tx + b.dy)))]
    ex, ez = u.forward.dx, w.forward.dy
    stress = [Eq(a.forward, damp * (a + dt * (C11 * ex + C13 * ez))), Eq(b.forward, damp * (b + dt * (C13 * ex + C33 * ez)))]
    if elastic:
        stress.append(Eq(t.forward, damp * (t + dt * C55 * (u.forward.dy + w.forward.dx))))
    src = SparseTimeFunction(name="src", grid=grid, npoint=2, nt=steps + 1)
    src.coordinates.data[:] = [[case["shot"], run["sourceDepth"]], [case["shot"], -run["sourceDepth"]]]
    time = (np.arange(steps + 1) + 0.5) * dt - delay
    # Same amplitude convention as the app: pressure 1/(2 pi) * integral of w(t - r cosh(u) / Vp) du.
    src.data[:, 0] = -1500**2 * dt / (H * dz) * time * np.exp(-((math.pi * run["freq"] * time) ** 2))
    src.data[:, 1] = -src.data[:, 0]
    rec = [SparseTimeFunction(name=n, grid=grid, npoint=len(case["offsets"]), nt=steps + 1) for n in ("ra", "rb")]
    for r in rec:
        r.coordinates.data[:] = [[case["shot"] + o, run["receiverDepth"]] for o in case["offsets"]]
    op = Operator(motion + stress + src.inject(a.forward, expr=src) + src.inject(b.forward, expr=src) + rec[0].interpolate(a) + rec[1].interpolate(b))
    op.apply(time_m=0, time_M=steps - 1)
    p = -(np.array(rec[0].data) + np.array(rec[1].data)) / 2
    t_out = np.arange(0, case["record"] + 1e-9, case["sample"])
    traces = [np.interp(t_out, np.arange(steps + 1) * dt - delay, p[:, i]) for i in range(p.shape[1])]
    out = {"case": f"marmousi2-{kind}", "code": f"Devito {devito.__version__.split('+')[0]}", "grid": [H, dz], "sample": case["sample"], "offsets": case["offsets"], "traces": {"streamer p": [[float(f"{v:.5g}") for v in r] for r in traces]}}
    (HERE / "reference").mkdir(exist_ok=True)
    (HERE / f"reference/marmousi2-{kind}.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")
    print(kind, shape, steps, "steps, peak", np.abs(p).max())


main()
