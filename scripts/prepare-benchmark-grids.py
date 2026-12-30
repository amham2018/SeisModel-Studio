"""Pack published Vp, Vs and density models as gzip-compressed uint16 grids in browser order."""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import shutil
import struct
import tarfile
import tempfile
import textwrap
import zipfile

import numpy as np

OUT = Path(__file__).resolve().parents[1] / "src/data"
MARM_SHA = "2722a5de0645d8fcf5750f380893d4875383af9b24988ece0bd07b943f5b0c91"
SALT_SHA = "a6d9313d0de47a59c8903d93965c753e11794003cf109b10cafe01ce6ab6a7e5"
VTI_SHA = "a71ea5956575b55e9d855cab519857ece18311cdacd3ccfc8c9e3fb6d893167e"
OVERTHRUST_SHA = "7c10f9aa29beab25a40fc0cccede6631284bc2fa7e45a3511dbdceba8f5cf246"


def check_source(source, expected):
    with source.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
            raise ValueError(f"Unexpected benchmark checksum: {source}")


def marmousi2(source):
    check_source(source, MARM_SHA)
    nx, nz = 13601, 2801
    file_header, trace_header = 3600, 240
    trace_bytes = trace_header + nz * 4
    with source.open("rb") as stream:
        stream.seek(3220)
        samples, _, encoding = struct.unpack(">HHH", stream.read(6))
        if samples != nz or encoding != 1:
            raise ValueError("Expected IBM float SEG-Y")
    if source.stat().st_size != file_header + nx * trace_bytes:
        raise ValueError("Unexpected Marmousi2 trace count")
    mapped = np.memmap(source, mode="r", dtype="uint8")
    words = np.ndarray((nx, nz), dtype=">u4", buffer=mapped,
                       offset=file_header + trace_header, strides=(trace_bytes, 4))
    words = words[::8, ::8]
    fraction = (words & 0xFFFFFF) / 2**24
    exponent = ((words >> 24) & 0x7F).astype(np.int16) - 64
    vp = fraction * np.exp2(4.0 * exponent) * 1000  # km/s to m/s
    if np.any(words >> 31) or not np.allclose(vp[:, 0], 1500, atol=1):
        raise ValueError("Unexpected Marmousi2 surface water layer")
    return vp


def marmousi2_vti(source):
    """Vp (m/s), density (kg/m³), epsilon and delta of the VTI Marmousi2 section, X first."""
    check_source(source, VTI_SHA)
    with zipfile.ZipFile(source) as archive:
        def read(name):
            member = next(m for m in archive.namelist() if m.endswith(f"/MODEL_{name}_351x1301_10m.vel"))
            return np.frombuffer(archive.read(member), dtype="<f4").reshape(1301, 351)
        vp, rho, epsilon, delta = map(read, ("P-WAVE_VELOCITY", "DENSITY", "EPSLION", "DELTA"))
    if epsilon.min() < 0 or epsilon.max() > 0.3 or np.any(delta > epsilon + 1e-6):
        raise ValueError("Unexpected Thomsen parameters")
    return vp, rho, epsilon, delta


def seg_eage(source, salt, sections=()):
    check_source(source, SALT_SHA if salt else OVERTHRUST_SHA)
    shape = (210, 676, 676) if salt else (187, 801, 801)  # Z, Y, X
    with tempfile.TemporaryDirectory() as tmp, tarfile.open(source, mode="r|gz") as archive:
        root = Path(tmp)
        suffix = "/saltf.zip" if salt else "/overthrust.vites"
        member = next(item for item in archive if item.isfile() and item.name.lower().endswith(suffix))
        raw = root / "velocity.bin"
        with archive.extractfile(member) as src:
            if salt:
                packed = root / "salt.zip"
                with packed.open("wb") as target:
                    shutil.copyfileobj(src, target)
                with zipfile.ZipFile(packed) as inner:
                    grid = next(name for name in inner.namelist() if Path(name).name.lower() == "saltf@@")
                    with inner.open(grid) as values, raw.open("wb") as target:
                        shutil.copyfileobj(values, target)
            else:
                with raw.open("wb") as target:
                    shutil.copyfileobj(src, target)
        if raw.stat().st_size != int(np.prod(shape)) * 4:
            raise ValueError("Unexpected SEG/EAGE grid byte count")
        source_grid = np.memmap(raw, mode="r", dtype=">f4", shape=shape)
        if sections:
            # Full-resolution vertical sections, named by the axis and zero-based index held fixed.
            return {name: (source_grid[:, int(name[1:]), :] if name[0] == "y" else source_grid[:, :, int(name[1:])]).T.copy()
                    for name in sections}
        z, xy = (3, 5) if salt else (2, 8)
        return source_grid[::z, ::xy, ::xy].transpose(1, 2, 0).copy()


def bay_of_plenty(source):
    check_source(source, "5ab2321f2e04d75e54367655fbb6e537075bab289aa8c73d28c9c4a59f62c873")
    points = np.loadtxt(source, skiprows=1).reshape(912, 357, 3)
    x, z = points[:, 0, 0], points[0, :, 1]
    if not (np.all(points[..., 0] == x[:, None]) and np.all(points[..., 1] == z[None, :])):
        raise ValueError("Unexpected Bay of Plenty sample ordering")
    # The published coordinates are rounded to metres. Select the nearest source node.
    x_out = x[0] + np.arange(228) * .720
    z_out = z[0] + np.arange(178) * .180
    xi = np.abs(x[:, None] - x_out).argmin(axis=0)
    zi = np.abs(z[:, None] - z_out).argmin(axis=0)
    return points[xi[:, None], zi, 2] * 1000


def los_angeles_basin(source):
    import h5py

    check_source(source, "051c8853440e713edc371ce3b125c7d20144946614afee04f34742fa0990cc86")
    # A rectangular crop without missing velocities in the top 2 km.
    with h5py.File(source, "r") as model:
        vp = model["vp"][:101:2, 88:183:2, 171:288:2]
    return vp.transpose(1, 2, 0)


def multiparameter_model(source, fault):
    if fault:
        check_source(source, "9c4ba831b46f395d3b7b4d422fa2df09b26dadb4cc91766090e5136bcb454d10")
        # true_fault.yml gives 10 m spacing and Vp in km/s.
        return np.fromfile(source, dtype="<f4").reshape(1200, 530)[::2, ::2] * 1000
    check_source(source, "ae2ba9104b49506a9d3afc0e00a3493e3c7ec30e48ce769593ca556f18324a56")
    # over_model.yml gives 25 m spacing and Vp in m/s.
    return np.fromfile(source, dtype="<f4").reshape(801, 187)


def segy_traces(stream, nx, nz):
    """Read fixed-length IBM float SEG-Y without decoding the whole file at once."""
    header = stream.read(3600)
    samples, _, encoding = struct.unpack(">HHH", header[3220:3226])
    if samples != nz or encoding != 1:
        raise ValueError("Expected IBM float SEG-Y")
    vp = np.empty((nx, nz), dtype="f4")
    for row in range(nx):
        trace = stream.read(240 + nz * 4)
        if len(trace) != 240 + nz * 4:
            raise ValueError("Unexpected trace count")
        words = np.frombuffer(trace, dtype=">u4", offset=240)
        exponent = ((words >> 24) & 0x7F).astype(np.int16) - 64
        vp[row] = (words & 0xFFFFFF) / 2**24 * np.exp2(4.0 * exponent)
        if np.any(words >> 31):
            raise ValueError("Negative velocity")
    if stream.read(1):
        raise ValueError("Unexpected trailing data")
    return vp


def bp_2004(source):
    check_source(source, "01b3d65c6318491b1412465c904614a6c35bd73ea0ffc6a8d866917181749b9c")
    with gzip.open(source) as stream:
        return segy_traces(stream, 5395, 1911)[::3, ::2]


def bp_2004_density(source):
    check_source(source, "109b3d4e955f7afa79db322cdbc511d944fa89f92a4a2422ec9aa78cae07efbf")
    with gzip.open(source) as stream:
        return segy_traces(stream, 5395, 1911)[::3, ::2]


def marmousi2_fine(source, prop="P-WAVE_VELOCITY"):
    check_source(source, "b6fe8d10ce6a6dfadf203a8d0e1a040ce9f2c6cb52c1366193d35113d61797fe")
    name = f"elastic-marmousi-model/model/MODEL_{prop}_1.25m.segy.tar.gz"
    with tarfile.open(source, mode="r|gz") as archive:
        member = next(item for item in archive if item.name == name)
        with tarfile.open(fileobj=archive.extractfile(member), mode="r|gz") as inner:
            model = next(item for item in inner if item.isfile() and item.name.endswith(".segy"))
            return segy_traces(inner.extractfile(model), 13601, 2801)[::4, ::4]


def beaufort(source):
    check_source(source, "32896ec094df28dfd43456f98c8c876b98988e2609f4207904fa66d04b46bda5")
    return np.load(source, allow_pickle=False)


def los_humeros(source, column=3):
    check_source(source, "6e6ce96b5373ba78b79c7bc639d7030f28364b0d5af422beea7f54c82005d78e")
    points = np.loadtxt(source, delimiter=",", skiprows=1).reshape(29, 69, 61, 6)
    expected = np.meshgrid(-3000 + np.arange(29) * 250, 2168000 + np.arange(69) * 250,
                           655000 + np.arange(61) * 250, indexing="ij")
    if not all(np.array_equal(points[..., axis], values) for axis, values in zip((2, 1, 0), expected)):
        raise ValueError("Unexpected Los Humeros sample ordering")
    # Z is elevation. Start at 3,000 m and run downwards.
    return points[24::-1, :, :, column].transpose(1, 2, 0)


def write_sections(grids, filename, variable, low=1000, high=12000):
    packed = {name: base64.b64encode(pack_grid(vp, low, high)).decode("ascii") for name, vp in grids.items()}
    payload = ",\n".join(f'    {name}: "{data}"' for name, data in packed.items())
    (OUT / filename).write_text(
        "// Generated by scripts/prepare-benchmark-grids.py. See README for attribution.\n"
        f"const {variable} = {{\n{payload}\n}};\n", encoding="ascii",
    )
    print(f"{variable}: {', '.join(grids)}, {sum(map(len, packed.values())):,} characters")


def hikurangi(source):
    check_source(source, "e147571b90ec986dd05bb097050283d46ce238ac2af4eb4a2aa1b3de7c5192bc")
    points = np.loadtxt(source).reshape(1168, 357, 3)
    x, z = points[:, 0, 0], points[0, :, 1]
    if not (np.all(points[..., 0] == x[:, None]) and np.all(points[..., 1] == z[None, :])):
        raise ValueError("Unexpected Hikurangi sample ordering")
    return points[..., 2] * 1000


def pack_grid(vp, low=1000, high=12000):
    if not np.all((vp >= low) & (vp <= high)):
        raise ValueError("Unexpected property range")
    samples = np.rint(vp).astype("<u2")
    # Unsigned modular differences along X preserve quantized values and compress smoothly.
    left_edge = np.zeros_like(samples[..., :1, :])
    deltas = np.diff(samples, axis=-2, prepend=left_edge).astype("<u2")
    return gzip.compress(deltas.tobytes(), compresslevel=9, mtime=0)


def write_grid(vp, filename, variable):
    packed = pack_grid(vp)
    lines = textwrap.wrap(base64.b64encode(packed).decode("ascii"), width=120)
    payload = "\n".join(lines)
    (OUT / filename).write_text(
        "// Generated by scripts/prepare-benchmark-grids.py. See README for attribution.\n"
        f"const {variable} = `\n{payload}\n`;\n", encoding="ascii",
    )
    print(f"{vp.shape}, {vp.min():.1f}–{vp.max():.1f} m/s, {len(packed):,} compressed bytes")


def write_geofwi(source):
    check_source(source, "c23e8e42b3c09a65457c4655221a3d1ad211d85d7d2b759b5fc222b358d82fcd")
    entries = []
    seen = set()
    with zipfile.ZipFile(source) as archive:
        with archive.open("geofwi/geofwi-size-layer-fault-salt-1-10.npy") as counts_file:
            counts = np.load(counts_file, allow_pickle=False)
        with archive.open("geofwi/geofwi.npy") as grids:
            version = np.lib.format.read_magic(grids)
            if version != (1, 0):
                raise ValueError("Unexpected GeoFWI NPY version")
            shape, fortran, dtype = np.lib.format.read_array_header_1_0(grids)
            if shape != (69476, 100, 100) or fortran or dtype != np.dtype("<f4"):
                raise ValueError("Unexpected GeoFWI Vp layout")
            if counts.shape != (30,) or counts.sum() != 49476 or np.any(counts < 3):
                raise ValueError("Unexpected GeoFWI category table")
            data_start = grids.tell()
            sample_bytes = 100 * 100 * dtype.itemsize
            start = 0
            for category, count in enumerate(counts):
                family = ("fold", "fault", "salt")[category % 3]
                layers = category // 3 + 2
                for index in (start + int(count) // 3, start + 2 * int(count) // 3):
                    grids.seek(data_start + index * sample_bytes)
                    # The publisher's plots are depth first. Studio stores X first.
                    vp = np.frombuffer(grids.read(sample_bytes), dtype=dtype).reshape(100, 100).T
                    packed = pack_grid(vp)
                    if packed in seen:
                        raise ValueError(f"Duplicate GeoFWI model at index {index}")
                    seen.add(packed)
                    entries.append([index, family, layers, base64.b64encode(packed).decode("ascii")])
                start += int(count)

    payload = ",\n".join("    " + json.dumps(entry, separators=(",", ":")) for entry in entries)
    (OUT / "geofwi-vp.js").write_text(
        "// Generated by scripts/prepare-benchmark-grids.py. See README for attribution.\n"
        f"const geoFwiVp = [\n{payload}\n];\n", encoding="ascii",
    )
    print(f"{len(entries)} GeoFWI grids, {sum(map(len, seen)):,} compressed bytes")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", choices=["marmousi2", "salt", "overthrust", "bay-of-plenty", "los-angeles", "fwi-fault", "fwi-overthrust", "geofwi", "bp-2004", "hikurangi",
                                          "salt-sections", "overthrust-sections", "marmousi2-5m", "beaufort", "los-humeros",
                                          "marmousi2-elastic", "bp-2004-density", "los-humeros-vs", "marmousi2-vti"])
    parser.add_argument("file", type=Path, help="Original source file listed in docs/manual.md")
    args = parser.parse_args()
    if args.model == "marmousi2":
        write_grid(marmousi2(args.file), "marmousi2-vp.js", "marmousi2Vp")
    elif args.model == "salt":
        write_grid(seg_eage(args.file, salt=True), "seg-eage-salt-vp.js", "segEageSaltVp")
    elif args.model == "overthrust":
        write_grid(seg_eage(args.file, salt=False), "seg-eage-overthrust-vp.js", "segEageOverthrustVp")
    elif args.model == "bay-of-plenty":
        write_grid(bay_of_plenty(args.file), "bay-of-plenty-vp.js", "bayOfPlentyVp")
    elif args.model == "los-angeles":
        write_grid(los_angeles_basin(args.file), "los-angeles-basin-vp.js", "losAngelesBasinVp")
    elif args.model == "fwi-fault":
        write_grid(multiparameter_model(args.file, fault=True), "fwi-fault-vp.js", "fwiFaultVp")
    elif args.model == "fwi-overthrust":
        write_grid(multiparameter_model(args.file, fault=False), "fwi-overthrust-vp.js", "fwiOverthrustVp")
    elif args.model == "bp-2004":
        write_grid(bp_2004(args.file), "bp-2004-vp.js", "bp2004Vp")
    elif args.model == "salt-sections":
        write_sections(seg_eage(args.file, True, ("y282", "y360", "x240", "x383")), "seg-eage-salt-sections.js", "saltSections")
    elif args.model == "overthrust-sections":
        write_sections(seg_eage(args.file, False, ("y200", "y600", "x200", "x400")), "seg-eage-overthrust-sections.js", "overthrustSections")
    elif args.model == "marmousi2-5m":
        write_grid(marmousi2_fine(args.file), "marmousi2-5m-vp.js", "marmousi2FineVp")
    elif args.model == "beaufort":
        write_grid(beaufort(args.file), "beaufort-vp.js", "beaufortVp")
    elif args.model == "los-humeros":
        write_grid(los_humeros(args.file), "los-humeros-vp.js", "losHumerosVp")
    elif args.model == "marmousi2-elastic":
        # Density in kg/m³ and Vs in m/s. Water has zero shear velocity.
        rho = np.rint(marmousi2_fine(args.file, "DENSITY") * 1000)
        vs = marmousi2_fine(args.file, "S-WAVE_VELOCITY")
        for step, name, variable in ((2, "marmousi2", "marmousi2Elastic"), (1, "marmousi2-5m", "marmousi2FineElastic")):
            write_sections({"rho": rho[::step, ::step], "vs": vs[::step, ::step]}, f"{name}-elastic.js", variable, 0, 5000)
    elif args.model == "bp-2004-density":
        write_sections({"rho": bp_2004_density(args.file) * 1000}, "bp-2004-density.js", "bp2004Elastic", 900, 3000)
    elif args.model == "los-humeros-vs":
        write_sections({"vs": los_humeros(args.file, 4)}, "los-humeros-vs.js", "losHumerosElastic", 0, 5000)
    elif args.model == "marmousi2-vti":
        vp, rho, epsilon, delta = marmousi2_vti(args.file)
        # Thomsen parameters are stored in units of 0.0001.
        write_sections({"vp": vp, "rho": rho, "eps": epsilon * 10000, "delta": delta * 10000}, "marmousi2-vti.js", "marmousi2Vti", 0, 5000)
    elif args.model == "hikurangi":
        write_grid(hikurangi(args.file), "hikurangi-vp.js", "hikurangiVp")
    else:
        write_geofwi(args.file)


if __name__ == "__main__":
    main()
