#!/usr/bin/env python3
"""Build local GIS geometry JS modules from taiwan-atlas TopoJSONs and station coordinates."""

import copy
import json
import os
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
VENDOR = DOCS / "vendor"
GEO_DIR = DOCS / "data" / "geo"
VIL_GEO_DIR = GEO_DIR / "villages"
STATIONS_DIR = DOCS / "data" / "stations"

TOPOJSON_CLIENT_URL = "https://cdn.jsdelivr.net/npm/topojson-client@3/dist/topojson-client.min.js"
ATLAS_URLS = {
    "counties": "https://cdn.jsdelivr.net/npm/taiwan-atlas/counties-10t.json",
    "towns": "https://cdn.jsdelivr.net/npm/taiwan-atlas/towns-10t.json",
    "villages": "https://cdn.jsdelivr.net/npm/taiwan-atlas/villages-10t.json",
}
TREE_URL = "https://vote.cec.gov.tw/2026-local/assets/def/tree-compiled.2026-local.min.json"


def fetch_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=45) as resp:
        return resp.read()


def write_vote_js(path: Path, key: str, payload) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = f'window.__VOTE_LOAD__({json.dumps(key)},{json.dumps(payload, ensure_ascii=False, separators=(",", ":"))});'
    path.write_text(text, encoding="utf-8")


def collect_arcs_from_geom(geom, used: set[int]) -> None:
    gtype = geom.get("type")
    if gtype == "Polygon":
        for ring in geom.get("arcs", []):
            for idx in ring:
                used.add(idx if idx >= 0 else ~idx)
    elif gtype == "MultiPolygon":
        for poly in geom.get("arcs", []):
            for ring in poly:
                for idx in ring:
                    used.add(idx if idx >= 0 else ~idx)
    elif gtype == "GeometryCollection":
        for child in geom.get("geometries", []):
            collect_arcs_from_geom(child, used)


def remap_geom_arcs(geom, old_to_new: dict[int, int]) -> None:
    gtype = geom.get("type")
    if gtype == "Polygon":
        geom["arcs"] = [
            [old_to_new[idx] if idx >= 0 else ~old_to_new[~idx] for idx in ring]
            for ring in geom.get("arcs", [])
        ]
    elif gtype == "MultiPolygon":
        geom["arcs"] = [
            [
                [old_to_new[idx] if idx >= 0 else ~old_to_new[~idx] for idx in ring]
                for ring in poly
            ]
            for poly in geom.get("arcs", [])
        ]
    elif gtype == "GeometryCollection":
        for child in geom.get("geometries", []):
            remap_geom_arcs(child, old_to_new)


def validate_geom_arcs(geom, arc_count: int) -> None:
    gtype = geom.get("type")
    if gtype == "Polygon":
        for ring in geom.get("arcs", []):
            for idx in ring:
                real = idx if idx >= 0 else ~idx
                assert 0 <= real < arc_count, f"Arc index {idx} out of bounds ({arc_count})"
    elif gtype == "MultiPolygon":
        for poly in geom.get("arcs", []):
            for ring in poly:
                for idx in ring:
                    real = idx if idx >= 0 else ~idx
                    assert 0 <= real < arc_count, f"Arc index {idx} out of bounds ({arc_count})"
    elif gtype == "GeometryCollection":
        for child in geom.get("geometries", []):
            validate_geom_arcs(child, arc_count)


def decode_arc_coords(arc, transform) -> list[tuple[float, float]]:
    sx, sy = transform["scale"]
    tx, ty = transform["translate"]
    x = 0
    y = 0
    pts = []
    for dx, dy in arc:
        x += dx
        y += dy
        pts.append((y * sy + ty, x * sx + tx))  # (lat, lng)
    return pts


def geom_bbox_centroid(geom, decoded_arcs: list[list[tuple[float, float]]]) -> list[float] | None:
    min_lat = 90.0
    max_lat = -90.0
    min_lng = 180.0
    max_lng = -180.0
    found = False

    def visit_ring(ring):
        nonlocal min_lat, max_lat, min_lng, max_lng, found
        for idx in ring:
            real = idx if idx >= 0 else ~idx
            for lat, lng in decoded_arcs[real]:
                found = True
                if lat < min_lat:
                    min_lat = lat
                if lat > max_lat:
                    max_lat = lat
                if lng < min_lng:
                    min_lng = lng
                if lng > max_lng:
                    max_lng = lng

    gtype = geom.get("type")
    if gtype == "Polygon":
        for ring in geom.get("arcs", []):
            visit_ring(ring)
    elif gtype == "MultiPolygon":
        for poly in geom.get("arcs", []):
            for ring in poly:
                visit_ring(ring)
    if not found:
        return None
    return [round((min_lat + max_lat) / 2, 5), round((min_lng + max_lng) / 2, 5)]


def load_station_centroids() -> dict[str, list[float]]:
    buckets: dict[str, list[list[float]]] = {}
    for p in sorted(STATIONS_DIR.glob("*.js")):
        txt = p.read_text(encoding="utf-8")
        m = re.match(r'^window\.__VOTE_LOAD__\("[^"]+",(.*)\);?\s*$', txt, re.S)
        if not m:
            continue
        data = json.loads(m.group(1))
        for st in data.get("stations", []):
            coords = st.get("coordinates")
            if not coords or len(coords) != 2:
                continue
            cc = st.get("countyCode", "")
            dc = st.get("deptCode", "")
            for lc in st.get("liCodes", []):
                vc = cc + dc + lc
                buckets.setdefault(vc, []).append(coords)
    out = {}
    for vc, pts in buckets.items():
        lat = sum(p[0] for p in pts) / len(pts)
        lng = sum(p[1] for p in pts) / len(pts)
        out[vc] = [round(lat, 5), round(lng, 5)]
    return out


def decode_tree_node(raw, shapes):
    if not isinstance(raw, list):
        return copy.deepcopy(raw)
    sh = shapes[raw[0]]
    obj = copy.deepcopy(sh["tpl"])
    for i, path_str in enumerate(sh["paths"]):
        parts = path_str.split(".")
        cur = obj
        for part in parts[:-1]:
            cur = cur[part]
        cur[parts[-1]] = raw[i + 1]
    return obj


def main() -> None:
    VENDOR.mkdir(parents=True, exist_ok=True)
    GEO_DIR.mkdir(parents=True, exist_ok=True)
    VIL_GEO_DIR.mkdir(parents=True, exist_ok=True)

    print("Downloading topojson-client.min.js...")
    (VENDOR / "topojson-client.min.js").write_bytes(fetch_bytes(TOPOJSON_CLIENT_URL))

    print("Downloading taiwan-atlas TopoJSON files...")
    counties_topo = json.loads(fetch_bytes(ATLAS_URLS["counties"]).decode("utf-8"))
    towns_topo = json.loads(fetch_bytes(ATLAS_URLS["towns"]).decode("utf-8"))
    villages_topo = json.loads(fetch_bytes(ATLAS_URLS["villages"]).decode("utf-8"))

    write_vote_js(GEO_DIR / "counties.js", "geo:counties", counties_topo)
    write_vote_js(GEO_DIR / "towns.js", "geo:towns", towns_topo)

    # Precompute town centroids for fallback
    town_transform = towns_topo["transform"]
    town_decoded_arcs = [decode_arc_coords(a, town_transform) for a in towns_topo["arcs"]]
    town_centroids: dict[str, list[float]] = {}
    for g in towns_topo["objects"]["towns"]["geometries"]:
        tc = g.get("properties", {}).get("TOWNCODE")
        if tc:
            c = geom_bbox_centroid(g, town_decoded_arcs)
            if c:
                town_centroids[tc] = c

    # Split villages-10t.json by countyCode with exact arc pruning
    vil_transform = villages_topo["transform"]
    vil_arcs = villages_topo["arcs"]
    vil_decoded_arcs = [decode_arc_coords(a, vil_transform) for a in vil_arcs]
    vil_geoms = villages_topo["objects"]["villages"]["geometries"]

    by_county: dict[str, list[dict]] = {}
    centroids: dict[str, list[float]] = {}

    for g in vil_geoms:
        props = g.get("properties", {})
        cc = props.get("COUNTYCODE")
        vc = props.get("VILLCODE")
        if cc:
            by_county.setdefault(cc, []).append(g)
        if vc:
            c = geom_bbox_centroid(g, vil_decoded_arcs)
            if c:
                centroids[vc] = c

    print(f"Computed {len(centroids)} village centroids from taiwan-atlas.")

    for cc, geoms in sorted(by_county.items()):
        county_geoms = copy.deepcopy(geoms)
        used_arcs: set[int] = set()
        for g in county_geoms:
            collect_arcs_from_geom(g, used_arcs)
        sorted_used = sorted(used_arcs)
        old_to_new = {old_idx: new_idx for new_idx, old_idx in enumerate(sorted_used)}
        new_arcs = [vil_arcs[old_idx] for old_idx in sorted_used]
        for g in county_geoms:
            remap_geom_arcs(g, old_to_new)
            validate_geom_arcs(g, len(new_arcs))

        county_topo = {
            "type": "Topology",
            "transform": vil_transform,
            "arcs": new_arcs,
            "objects": {
                "villages": {
                    "type": "GeometryCollection",
                    "geometries": county_geoms,
                }
            },
        }
        write_vote_js(VIL_GEO_DIR / f"{cc}.js", f"geo:villages:{cc}", county_topo)

    print(f"Wrote {len(by_county)} per-county village TopoJSON JS files.")

    # Fill missing 2026 villages from station coordinates & CEC tree
    station_centroids = load_station_centroids()
    filled_from_stations = 0
    for vc, coord in station_centroids.items():
        if vc not in centroids:
            centroids[vc] = coord
            filled_from_stations += 1

    # Ensure every CEC 2026 village exists in centroids (fallback to town centroid if no station/atlas)
    tree = json.loads(fetch_bytes(TREE_URL).decode("utf-8"))
    shapes = tree["_SHAPES"]
    filled_from_town = 0
    for ck in tree["_AREAROOT"]["next"]:
        c = decode_tree_node(tree[ck], shapes)
        cc = c["serial"]["c"]
        for dk in c.get("next", []):
            d = decode_tree_node(tree[dk], shapes)
            dc = d["serial"]["d"]
            for vk in d.get("next") or []:
                v = decode_tree_node(tree[vk], shapes)
                vc = cc + dc + v["serial"]["v"]
                if vc not in centroids:
                    tc = cc + dc
                    if tc in town_centroids:
                        centroids[vc] = town_centroids[tc]
                        filled_from_town += 1

    write_vote_js(GEO_DIR / "village-centroids.js", "geo:vcentroids", centroids)
    print(
        f"Wrote village-centroids.js: total={len(centroids)} "
        f"(atlas={len(centroids)-filled_from_stations-filled_from_town}, "
        f"stations={filled_from_stations}, town_fallback={filled_from_town})"
    )


if __name__ == "__main__":
    main()
