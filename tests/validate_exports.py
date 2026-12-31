import json
from pathlib import Path
import numpy as np
import pyarrow.parquet as pq
import segyio
p=Path("test-output")
version = Path("src/version.txt").read_text().strip()

def verify(prefix, reference):
    expected=json.loads((p/reference).read_text())
    c=expected["c"]
    a=np.asarray(expected["arr"],dtype=np.float32).reshape(c["ny"],c["nx"],c["ns"])
    np.testing.assert_array_equal(np.load(p/(prefix+".npy"),allow_pickle=False),a[0] if c["dim"]=="2D" else a)
    t=pq.read_table(p/(prefix+".parquet"))
    np.testing.assert_array_equal(t["amplitude"].to_numpy(),a.ravel())
    np.testing.assert_array_equal(t["sample_index"].to_numpy(),np.tile(np.arange(c["ns"]),c["nx"]*c["ny"]))
    np.testing.assert_array_equal(t["inline"].to_numpy(),np.repeat(c["il"]+np.arange(c["ny"])*c["step"],c["nx"]*c["ns"]))
    np.testing.assert_array_equal(t["crossline"].to_numpy(),np.tile(np.repeat(c["xl"]+np.arange(c["nx"])*c["step"],c["ns"]),c["ny"]))
    np.testing.assert_allclose(t["depth_m" if c["domain"]=="Depth" else "time_s"].to_numpy(),np.tile(np.arange(c["ns"])*(c["dz"] if c["domain"]=="Depth" else c["dt"]/1000),c["nx"]*c["ny"]))
    metadata={k.decode():v.decode() for k,v in t.schema.metadata.items()}
    assert metadata["exporter_version"] == version
    assert pq.read_metadata(p/(prefix+".parquet")).created_by == "SeisModel Studio " + version
    assert metadata["model_method"] == c["modelMethod"]
    assert int(metadata["random_seed"]) == c["seed"]
    assert metadata["wavelet"] == c["wave"]
    assert float(metadata["configured_frequency_hz"]) == c["freq"]
    assert metadata["dimension"]==c["dim"]
    assert json.loads(metadata["shape"])==list(a.shape)
    assert metadata["axis_order"]=="inline,crossline,sample"
    assert metadata["domain"]==c["domain"]
    assert metadata["vertical_unit"]==("m" if c["domain"]=="Depth" else "s")
    assert metadata["value_unit"]=="relative amplitude"
    assert float(metadata["sample_interval"])==(c["dz"] if c["domain"]=="Depth" else c["dt"]/1000)
    y,x=np.indices(a.shape[:2])
    angle=np.deg2rad(c["az"])
    east=c["x0"]+x*c["dx"]*np.sin(angle)+y*c["dy"]*np.cos(angle)
    north=c["y0"]+x*c["dx"]*np.cos(angle)-y*c["dy"]*np.sin(angle)
    for key,grid in [("x_m",east),("y_m",north)]:
        np.testing.assert_allclose(t[key].to_numpy(),np.repeat(grid.ravel(),c["ns"]),rtol=0,atol=1e-7)
    with segyio.open(str(p/(prefix+".sgy")),ignore_geometry=True) as f:
        # segyio 1.x assumes EBCDIC for text. This writer emits ASCII.
        with (p/(prefix+".sgy")).open("rb") as stream:
            header = stream.read(3200).decode("ascii")
        assert f"EXPORTED BY SEISMODEL STUDIO {version}" in header
        assert f"MODEL METHOD {c['modelMethod']} / SEED {c['seed']}" in header
        assert f"WAVELET {c['wave']} / CONFIGURED FREQUENCY {c['freq']} HZ" in header
        assert f.tracecount==c["nx"]*c["ny"]
        assert f.bin[segyio.BinField.Format]==5
        assert f.bin[segyio.BinField.Interval]==round((c["dz"] if c["domain"]=="Depth" else c["dt"])*1000)
        np.testing.assert_array_equal(f.trace.raw[:],a.reshape(-1,c["ns"]))
        assert f.bin[segyio.BinField.MeasurementSystem] == 1  # metres
        field = segyio.TraceField
        def headers(key):
            return f.attributes(key)[:]

        np.testing.assert_array_equal(headers(field.INLINE_3D), (c["il"] + y * c["step"]).ravel())
        np.testing.assert_array_equal(headers(field.CROSSLINE_3D), (c["xl"] + x * c["step"]).ravel())
        np.testing.assert_array_equal(headers(field.TRACE_SAMPLE_COUNT), c["ns"])
        np.testing.assert_array_equal(headers(field.TRACE_SAMPLE_INTERVAL), f.bin[segyio.BinField.Interval])
        np.testing.assert_array_equal(headers(field.CoordinateUnits), 1)
        scalar = headers(field.SourceGroupScalar)
        np.testing.assert_array_equal(scalar, -100)
        # Zero-offset synthetics share source, receiver and ensemble locations.
        # Integer centimetres introduce at most half a centimetre of rounding.
        for x_key, y_key in [(field.SourceX, field.SourceY), (field.GroupX, field.GroupY),
                             (field.CDP_X, field.CDP_Y)]:
            for key, grid in [(x_key, east), (y_key, north)]:
                np.testing.assert_allclose(headers(key) / -scalar, grid.ravel(),
                                           rtol=0, atol=0.00500001)
    if c["domain"]=="Depth":
        assert pq.ParquetFile(p/(prefix+".parquet")).num_row_groups>1
    print(prefix+": independent NumPy, PyArrow and segyio read-back passed")
verify("model","expected.json")
verify("depth","depth-expected.json")
verify("line","line.json")

def verify_materials(dim):
    if dim == "2D":
        # At 10 m the first sediment sample replaces seawater.
        vp = np.tile([1500, 1500, 2000, 2000], (3, 1))
        rho = np.tile([1.03, 1.03, 2, 2], (3, 1))
        vs = np.tile([0, 0, 552, 552], (3, 1))
    else:
        vp = 1800 + 25 * np.arange(24).reshape(2, 3, 4)
        rho = np.full(vp.shape, 2.25)
        vs = np.minimum(vp / 1.7, np.maximum(250, 0.862 * vp - 1172))
    for kind, column, unit, expected in [
        ("velocity", "vp_m_s", "m/s", vp),
        ("shear", "vs_m_s", "m/s", vs),
        ("density", "density_g_cm3", "g/cm3", rho),
        ("impedance", "impedance_mrayl", "MRayl", vp * rho / 1000),
    ]:
        stem = p / f"{dim}-{kind}"
        array = np.load(stem.with_suffix(".npy"), allow_pickle=False)
        assert array.dtype == np.dtype("<f4")
        np.testing.assert_array_equal(array, expected.astype(np.float32))
        table = pq.read_table(stem.with_suffix(".parquet"))
        meta = table.schema.metadata
        assert meta[b"exporter_version"] == version.encode()
        assert b"wavelet" not in meta
        assert meta[b"dataset"] == kind.encode()
        assert meta[b"value_unit"] == unit.encode()
        assert meta[b"domain"] == b"Depth" and meta[b"vertical_unit"] == b"m"
        assert meta[b"dimension"] == dim.encode()
        assert json.loads(meta[b"shape"]) == list(vp.reshape(-1, 3, 4).shape)
        assert float(meta[b"sample_interval"]) == 5
        np.testing.assert_array_equal(table["depth_m"].to_numpy(), np.tile([0, 5, 10, 15], vp.size // 4))
        np.testing.assert_array_equal(table[column].to_numpy(), array.ravel())
    print(dim, "velocity, density and impedance passed")

for dimension in ("2D", "3D"):
    verify_materials(dimension)
for kind, domain, unit in [("phase","Time","rad"), ("frequency","Time","Hz"), ("frequency","Depth","cycles/m")]:
    table = pq.read_table(p / f"{kind}-{domain}.parquet")
    assert table.schema.metadata[b"value_unit"] == unit.encode(), table.schema.metadata[b"value_unit"]
    # Exclude filter transients and the first backward difference after the left edge.
    actual = table["attribute_value"].to_numpy().reshape(2,256)[:,32:-32]
    if kind == "phase":
        expected = np.arange(32,224)*np.pi/4 + .3
        error = np.angle(np.exp(1j*(actual-expected)))
        np.testing.assert_allclose(error,0,atol=.002)
    else:
        np.testing.assert_allclose(actual,62.5 if domain=="Time" else .0625,rtol=.005)
    print(kind,domain,"analytical cosine and units passed")
    with (p / f"{kind}-{domain}.sgy").open("rb") as stream:
        assert f"ATTRIBUTE UNITS: {unit}" in stream.read(3200).decode("ascii")

# Independently check both Gram matrix orientations against NumPy SVD.
for case in json.loads((p/"eigen-cases.json").read_text()):
    singular = np.linalg.svd(np.asarray(case["traces"]), compute_uv=False)
    expected = singular[0]**2 / np.sum(singular**2)
    np.testing.assert_allclose(case["value"], expected, rtol=1e-8, atol=1e-10)
print("Eigenstructure coherence matched independent SVD")
