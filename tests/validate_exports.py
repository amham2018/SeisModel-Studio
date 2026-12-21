import json
from pathlib import Path
import numpy as np
import pyarrow.parquet as pq
import segyio
p=Path("test-output")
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
    if prefix=="line":
        print("2D line: NumPy and PyArrow read-back passed")
        return
    with segyio.open(str(p/(prefix+".sgy")),ignore_geometry=True) as f:
        assert f.tracecount==c["nx"]*c["ny"]
        assert f.bin[segyio.BinField.Format]==5
        assert f.bin[segyio.BinField.Interval]==round((c["dz"] if c["domain"]=="Depth" else c["dt"])*1000)
        np.testing.assert_array_equal(f.trace.raw[:],a.reshape(-1,c["ns"]))
        assert f.header[0][segyio.TraceField.INLINE_3D]==c["il"]
        assert f.header[0][segyio.TraceField.CROSSLINE_3D]==c["xl"]
    if c["domain"]=="Depth":
        assert pq.ParquetFile(p/(prefix+".parquet")).num_row_groups>1
    print(prefix+": independent NumPy, PyArrow and segyio read-back passed")
verify("model","expected.json")
verify("depth","depth-expected.json")
verify("line","line.json")
