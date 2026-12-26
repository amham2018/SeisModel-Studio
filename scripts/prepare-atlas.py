"""Package the world outline and place names of the regional maps from Natural Earth (public domain).

Usage: python scripts/prepare-atlas.py <folder with ne_110m_land.geojson and ne_10m_populated_places_simple.geojson>
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
text = (ROOT/"src/data/etopo-2022-regions.js").read_text()
regions = json.loads(text.split("const etopoRegions = ", 1)[1].strip().removesuffix(";"))
extents = {key: value["extent"] for key, value in regions.items()} | {"dutch-north-sea": [2, 51, 8, 56]}

land = []
for feature in json.loads((source/"ne_110m_land.geojson").read_text())["features"]:
    shape = feature["geometry"]
    for polygon in [shape["coordinates"]] if shape["type"] == "Polygon" else shape["coordinates"]:
        ring, last = [], None
        for x, y in polygon[0]:
            point = (round(x*2), round(y*2))
            if point != last:
                ring += point
                last = point
        if len(ring) >= 8:
            land.append(ring)

places = {}
towns = json.loads((source/"ne_10m_populated_places_simple.geojson").read_text())["features"]
for key, (west, south, east, north) in extents.items():
    inside = []
    for town in towns:
        x, y = town["geometry"]["coordinates"][:2]
        if west < x < east and south < y < north:
            p = town["properties"]
            inside.append((p["scalerank"], -p["pop_max"], p["name"], round(x, 2), round(y, 2)))
    if inside:
        places[key] = [[name, x, y] for _, _, name, x, y in sorted(inside)[:14]]

(ROOT/"src/data/atlas.js").write_text(
    "// Natural Earth, public domain. World land in half degrees, and towns in each region.\n"
    "const regionalWorldLand = " + json.dumps(land, separators=(",", ":")) + ";\n"
    "const regionalPlaces = " + json.dumps(places, separators=(",", ":"), ensure_ascii=False) + ";\n")
