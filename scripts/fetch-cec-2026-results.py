#!/usr/bin/env python3
"""Fetch and parse live 2026 CEC local election results into split window.__VOTE_LOAD__ JS modules."""

import argparse
import asyncio
import copy
import datetime
import hashlib
import html as html_lib
import json
import random
import re
import time
from pathlib import Path

import aiohttp
from lxml import html as lxml_html

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
RES_DIR = DOCS / "data" / "results"
VIL_RES_DIR = RES_DIR / "villages"

CEC_BASE = "https://vote.cec.gov.tw/2026-local/"
TREE_URL = CEC_BASE + "assets/def/tree-compiled.2026-local.min.json"

CONCURRENCY = 12
MAX_RETRIES = 6


def write_vote_js(path: Path, key: str, payload) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = f'window.__VOTE_LOAD__({json.dumps(key)},{json.dumps(payload, ensure_ascii=False, separators=(",", ":"))});'
    path.write_text(text, encoding="utf-8")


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


def normalize_party(party: str) -> str:
    p = re.sub(r"\s+", "", party or "")
    if not p or p in ("無", "無黨籍及未經政黨推薦", "無黨籍"):
        return "無黨籍"
    return p


def extract_cell_text(el) -> str:
    parts = []
    if el.text:
        parts.append(el.text)
    for child in el:
        if child.tag == "img":
            src = child.get("src", "")
            m = re.search(r"([0-9A-Fa-f]{4,6})\.png", src)
            if m:
                parts.append(f"@{m.group(1)}@")
            elif child.get("alt"):
                parts.append(child.get("alt"))
        else:
            parts.append(extract_cell_text(child))
        if child.tail:
            parts.append(child.tail)
    return re.sub(r"\s+", " ", "".join(parts)).strip()


def parse_vote_html(raw_html: str) -> dict:
    doc = lxml_html.fromstring(raw_html)
    title_el = doc.xpath('.//*[contains(@class,"vote-table-header-title")]//b')
    title = title_el[0].text_content().strip() if title_el else ""

    header_sub = doc.xpath('.//*[contains(@class,"vote-table-header-subtitle")]')
    sub_text = header_sub[0].text_content() if header_sub else ""
    seats_m = re.search(r"應選人數:\s*(\d+)", sub_text)
    women_m = re.search(r"婦女應當選名額:\s*(\d+)", sub_text)
    prog_m = re.search(r"已送投票所數/總投票所數:\s*(\d+)/(\d+)", sub_text)

    footer_el = doc.xpath('.//*[@id="vote-table-footer"]//*[contains(@class,"vote-table-footer-right")]')
    footer_text = footer_el[0].text_content() if footer_el else ""
    upd_m = re.search(r"資料更新時間:\s*([0-9/:\s]+)", footer_text)
    updated = upd_m.group(1).strip() if upd_m else ""

    headers = [re.sub(r"\s+", "", th.text_content()) for th in doc.xpath(".//table//thead//th")]
    col_idx = {}
    for idx, h in enumerate(headers):
        if "號次" in h:
            col_idx["no"] = idx
        elif "姓名" in h:
            col_idx["name"] = idx
        elif "性別" in h:
            col_idx["gender"] = idx
        elif "得票數" in h:
            col_idx["votes"] = idx
        elif "得票率" in h:
            col_idx["pct"] = idx
        elif "政黨" in h:
            col_idx["party"] = idx
        elif "當選" in h or "註記" in h:
            col_idx["elected"] = idx

    cands = []
    for tr in doc.xpath(".//table//tbody//tr"):
        tds = tr.xpath("./td")
        if not tds:
            continue

        def get_td(key, default_idx):
            i = col_idx.get(key, default_idx)
            return tds[i] if i is not None and i < len(tds) else None

        no_td = get_td("no", 0)
        name_td = get_td("name", 1)
        gender_td = get_td("gender", 2)
        votes_td = get_td("votes", 3)
        pct_td = get_td("pct", 4)
        party_td = get_td("party", 5)

        no_str = re.sub(r"[^\d]", "", no_td.text_content() if no_td is not None else "")
        no = int(no_str) if no_str else 0
        name = extract_cell_text(name_td) if name_td is not None else ""
        gender = (gender_td.text_content() if gender_td is not None else "").strip()
        votes_str = re.sub(r"[^\d]", "", votes_td.text_content() if votes_td is not None else "")
        votes = int(votes_str) if votes_str else 0
        pct_str = re.sub(r"[^\d.]", "", pct_td.text_content() if pct_td is not None else "")
        pct = float(pct_str) if pct_str else 0.0
        party = normalize_party(party_td.text_content() if party_td is not None else "")

        elected = False
        if "elected" in col_idx:
            el_td = tds[col_idx["elected"]]
            el_txt = el_td.text_content().strip()
            has_mark = bool(el_td.xpath(".//img | .//svg | .//span"))
            if el_txt in ("*", "◎", "當選", "V", "v", "✓", "✔") or "當選" in el_txt or (has_mark and el_txt != ""):
                elected = True
        else:
            row_cls = (tr.get("class") or "").lower()
            if "elected" in row_cls:
                elected = True
            elif name_td is not None and ("*" in name or "◎" in name):
                elected = True

        cand = {
            "no": no,
            "name": name,
            "gender": gender,
            "votes": votes,
            "pct": pct,
            "party": party,
        }
        if elected:
            cand["elected"] = True
        cands.append(cand)

    return {
        "title": title,
        "seats": int(seats_m.group(1)) if seats_m else 1,
        "womenSeats": int(women_m.group(1)) if women_m else 0,
        "sent": int(prog_m.group(1)) if prog_m else 0,
        "total": int(prog_m.group(2)) if prog_m else 0,
        "updated": updated,
        "cands": cands,
    }


def apply_select_mutation(base_list, mutation):
    if isinstance(mutation, list):
        return list(mutation)
    if isinstance(mutation, dict) and "select" in mutation:
        sel = mutation["select"]
        sel_list = sel if isinstance(sel, list) else [sel]
        return [x for x in base_list if x in sel_list]
    return list(base_list)


def build_jobs(tree: dict) -> tuple[list[dict], dict]:
    shapes = tree["_SHAPES"]
    counties = tree["_AREAROOT"]["next"]
    td_excl = set(tree["Hfd0"]["next"]["exclude"])

    t4_allowed = set()
    for ov in tree["c000"].get("overrides", []):
        if "Ifd0" in ov.get("conditions", {}).get("ancestors", []) and "next" in ov.get("mutations", {}):
            nxt = ov["mutations"]["next"]
            if isinstance(nxt, list):
                t4_allowed = set(nxt)

    jobs = []
    county_meta = {}

    for ck in counties:
        c = decode_tree_node(tree[ck], shapes)
        cc = c["serial"]["c"]
        cname = c["zh"]
        dists = c.get("next", [])
        county_meta[cc] = {"name": cname, "dists": {}}

        # 1. County Mayor (TC_c)
        jobs.append({
            "kind": "TC_c",
            "cc": cc,
            "url": f"{CEC_BASE}zh-TW/TC/{cc}000000000000.html",
        })

        # Overrides at county level
        t1_areas = []
        td_dists = list(dists) if ck not in td_excl else []
        t4_dists = list(dists) if ck in t4_allowed else []

        for ov in c.get("overrides", []):
            anc = ov.get("conditions", {}).get("ancestors", [])
            mut = ov.get("mutations", {})
            if "qbd0" in anc and "next" in mut:
                t1_areas = mut["next"]
            if "Gfd0" in anc and "next" in mut:
                td_dists = apply_select_mutation(dists, mut["next"])
            if "Ifd0" in anc and "next" in mut:
                t4_dists = apply_select_mutation(dists, mut["next"])

        # 2. Councilors (T1/T2/T3)
        for ak in t1_areas:
            a = decode_tree_node(tree[ak], shapes)
            y = a["serial"]["y"]
            inherit = a.get("inherit")
            if inherit == "rbd0":
                prefix, vtype = "T2", "03"
            elif inherit == "sbd0":
                prefix, vtype = "T3", "02"
            else:
                prefix, vtype = "T1", "01"

            area_depts = []
            for sub_k in a.get("next") or []:
                sub_node = decode_tree_node(tree[sub_k], shapes)
                d_code = sub_node.get("serial", {}).get("d")
                if d_code:
                    area_depts.append(d_code)

            jobs.append({
                "kind": "T_c",
                "cc": cc,
                "prefix": prefix,
                "y": y,
                "voterType": vtype,
                "depts": area_depts,
                "url": f"{CEC_BASE}zh-TW/{prefix}/{cc}{y}0000000000.html",
            })

        # 3. County Mayor District Breakdown (TC_d) & Villages (TV)
        dist_code_by_key = {}
        for dk in dists:
            d = decode_tree_node(tree[dk], shapes)
            dc = d["serial"]["d"]
            dname = d["zh"]
            dist_code_by_key[dk] = dc
            county_meta[cc]["dists"][dc] = dname

            jobs.append({
                "kind": "TC_d",
                "cc": cc,
                "dc": dc,
                "dname": dname,
                "url": f"{CEC_BASE}zh-TW/TC/{cc}00{dc}0000000.html",
            })

            for vk in d.get("next") or []:
                v = decode_tree_node(tree[vk], shapes)
                vc = v["serial"]["v"]
                vname = v["zh"]
                jobs.append({
                    "kind": "TV",
                    "cc": cc,
                    "dc": dc,
                    "vc": vc,
                    "dname": dname,
                    "vname": vname,
                    "url": f"{CEC_BASE}zh-TW/TV/{cc}00{dc}{vc}0000.html",
                })

        # 4. Township / Indigenous District Mayor (TD)
        for dk in td_dists:
            dc = dist_code_by_key.get(dk)
            if not dc:
                dc = decode_tree_node(tree[dk], shapes)["serial"]["d"]
            jobs.append({
                "kind": "TD",
                "cc": cc,
                "dc": dc,
                "dname": county_meta[cc]["dists"].get(dc, ""),
                "url": f"{CEC_BASE}zh-TW/TD/{cc}00{dc}0000000.html",
            })

        # 5. Township / Indigenous District Representatives (T4/T5/T6)
        for dk in t4_dists:
            d = decode_tree_node(tree[dk], shapes)
            dc = d["serial"]["d"]
            for ov in d.get("overrides") or []:
                anc = ov.get("conditions", {}).get("ancestors", [])
                if "Ifd0" in anc and "next" in ov.get("mutations", {}):
                    m = ov["mutations"]["next"]
                    area_keys = m if isinstance(m, list) else [m]
                    for ak in area_keys:
                        a = decode_tree_node(tree[ak], shapes)
                        y = a["serial"]["y"]
                        inherit = a.get("inherit")
                        if inherit == "Kfd0":
                            prefix = "T5"
                        elif inherit == "Lfd0":
                            prefix = "T6"
                        else:
                            prefix = "T4"
                        jobs.append({
                            "kind": "T_r",
                            "cc": cc,
                            "dc": dc,
                            "dname": county_meta[cc]["dists"].get(dc, d["zh"]),
                            "prefix": prefix,
                            "y": y,
                            "url": f"{CEC_BASE}zh-TW/{prefix}/{cc}{y}{dc}0000000.html",
                        })

    return jobs, county_meta


async def fetch_one(session: aiohttp.ClientSession, sem: asyncio.Semaphore, job: dict) -> tuple[dict, str | None, str | None]:
    url = job["url"]
    last_err = None
    for attempt in range(MAX_RETRIES):
        try:
            async with sem:
                async with session.get(url, timeout=aiohttp.ClientTimeout(total=20)) as resp:
                    if resp.status == 200:
                        txt = await resp.text(encoding="utf-8", errors="replace")
                        if "vote-table-content" in txt:
                            return job, txt, None
                        last_err = "no vote-table-content (throttled or missing)"
                    else:
                        last_err = f"HTTP {resp.status}"
                        if resp.status == 404:
                            break
        except Exception as exc:
            last_err = str(exc)
        await asyncio.sleep(0.5 * (2 ** min(attempt, 4)) + random.uniform(0.05, 0.45))
    return job, None, last_err


async def fetch_batch(session: aiohttp.ClientSession, jobs: list[dict], concurrency: int, label: str, pace_s: float = 0.0) -> tuple[list[tuple[dict, dict]], list[tuple[dict, str]]]:
    sem = asyncio.Semaphore(concurrency)
    parsed_ok = []
    failed = []
    t0 = time.time()

    async def paced_fetch(j):
        if pace_s > 0:
            await asyncio.sleep(random.uniform(0, pace_s))
        return await fetch_one(session, sem, j)

    tasks = [asyncio.create_task(paced_fetch(j)) for j in jobs]
    done_cnt = 0
    for coro in asyncio.as_completed(tasks):
        job, html_txt, err = await coro
        done_cnt += 1
        if html_txt is not None:
            try:
                parsed = parse_vote_html(html_txt)
                if not parsed["cands"]:
                    failed.append((job, "parsed 0 cands"))
                else:
                    parsed_ok.append((job, parsed))
            except Exception as p_err:
                failed.append((job, f"parse error: {p_err}"))
        else:
            failed.append((job, err or "unknown"))
        if done_cnt % 1000 == 0 or done_cnt == len(jobs):
            print(f"[{label}] Progress: {done_cnt}/{len(jobs)} ({time.time()-t0:.1f}s), retry_queue={len(failed)}")
    return parsed_ok, failed


async def fetch_all(jobs: list[dict]) -> tuple[list[tuple[dict, dict]], list[tuple[dict, str]]]:
    connector = aiohttp.TCPConnector(limit=CONCURRENCY, ssl=False)
    headers = {"User-Agent": "Mozilla/5.0"}
    parsed_ok = []
    failed = []
    async with aiohttp.ClientSession(connector=connector, headers=headers) as session:
        if len(jobs) <= 150:
            sem = asyncio.Semaphore(1)
            for idx, j in enumerate(jobs, 1):
                job, html_txt, err = await fetch_one(session, sem, j)
                if html_txt is not None:
                    try:
                        parsed = parse_vote_html(html_txt)
                        if parsed["cands"]:
                            parsed_ok.append((job, parsed))
                        else:
                            failed.append((job, "parsed 0 cands"))
                    except Exception as p_err:
                        failed.append((job, f"parse error: {p_err}"))
                else:
                    failed.append((job, err or "unknown"))
                if idx % 20 == 0 or idx == len(jobs):
                    print(f"[gentle-seq] Progress: {idx}/{len(jobs)}, errors={len(failed)}")
                await asyncio.sleep(0.22)
            return parsed_ok, failed

        # Chunk into <=3500 requests with 15s cooldown to stay below CEC WAF sliding-window limit
        chunk_size = 3500
        for i in range(0, len(jobs), chunk_size):
            chunk = jobs[i : i + chunk_size]
            ok, bad = await fetch_batch(session, chunk, CONCURRENCY, f"pass1-{i//chunk_size+1}")
            parsed_ok.extend(ok)
            failed.extend(bad)
            if i + chunk_size < len(jobs):
                print("Cooling down 15s between chunks...")
                await asyncio.sleep(15)
        for attempt_pass, (wait_s, conc, pace) in enumerate([(20, 4, 0.12), (25, 2, 0.25)], start=2):
            if not failed:
                break
            print(f"Cooling down {wait_s}s before pass{attempt_pass} retry for {len(failed)} items...")
            await asyncio.sleep(wait_s)
            retry_jobs = [j for j, _ in failed]
            ok_r, still_bad = await fetch_batch(session, retry_jobs, conc, f"pass{attempt_pass}", pace_s=pace)
            parsed_ok.extend(ok_r)
            failed = still_bad
    return parsed_ok, failed


def leading_cand(cands: list[dict]) -> dict | None:
    if not cands:
        return None
    ranked = sorted(cands, key=lambda c: (-c["votes"], c["no"]))
    return ranked[0]


def main() -> None:
    import urllib.request

    parser = argparse.ArgumentParser(description="Fetch 2026 CEC local election results.")
    parser.add_argument(
        "--skip-if-unchanged",
        action="store_true",
        help="Skip writing docs/data/results/* if vote dataHash matches existing summary.js.",
    )
    parser.add_argument(
        "--patch-missing",
        action="store_true",
        help="Only fetch jobs missing from existing docs/data/results/* and merge them in.",
    )
    args = parser.parse_args()

    print("Fetching CEC tree JSON...")
    req = urllib.request.Request(TREE_URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        tree = json.loads(r.read().decode("utf-8"))

    jobs, county_meta = build_jobs(tree)

    mayor = {}
    councilor = {cc: [] for cc in county_meta}
    town_mayor = {}
    town_rep = {}
    villages_by_county: dict[str, dict] = {cc: {} for cc in county_meta}

    summary_path = RES_DIR / "summary.js"
    if args.patch_missing and summary_path.exists():
        old_sum = json.loads(re.match(r'^window\.__VOTE_LOAD__\("res:summary",(.*)\);?\s*$', summary_path.read_text(encoding="utf-8"), re.S).group(1))
        mayor = old_sum.get("mayor", {})
        councilor = old_sum.get("councilor", councilor)
        town_mayor = old_sum.get("townMayor", {})
        town_rep = old_sum.get("townRep", {})
        for cc in county_meta:
            vp = VIL_RES_DIR / f"{cc}.js"
            if vp.exists():
                vd = json.loads(re.match(r'^window\.__VOTE_LOAD__\("[^"]+",(.*)\);?\s*$', vp.read_text(encoding="utf-8"), re.S).group(1))
                villages_by_county[cc] = vd.get("villages", {})

        def is_job_missing(j: dict) -> bool:
            k, cc = j["kind"], j["cc"]
            if k == "TC_c":
                return not mayor.get(cc, {}).get("cands")
            if k == "TC_d":
                return not mayor.get(cc, {}).get("districts", {}).get(j["dc"], {}).get("cands")
            if k == "T_c":
                return not any(a["prefix"] == j["prefix"] and a["y"] == j["y"] and a.get("cands") for a in councilor.get(cc, []))
            if k == "TD":
                return not town_mayor.get(cc + j["dc"], {}).get("cands")
            if k == "T_r":
                return not any(a["prefix"] == j["prefix"] and a["y"] == j["y"] and a.get("cands") for a in town_rep.get(cc + j["dc"], []))
            if k == "TV":
                return not villages_by_county.get(cc, {}).get(j["dc"] + j["vc"], {}).get("cands")
            return True

        jobs = [j for j in jobs if is_job_missing(j)]
        print(f"Patch mode: {len(jobs)} missing jobs to fetch.")

    kind_counts = {}
    for j in jobs:
        kind_counts[j["kind"]] = kind_counts.get(j["kind"], 0) + 1
    print("Planned jobs:", kind_counts, "TOTAL:", len(jobs))

    parsed_ok, errors = asyncio.run(fetch_all(jobs)) if jobs else ([], [])
    if errors:
        print(f"WARNING: {len(errors)} errors encountered. First 10:")
        for j, e in errors[:10]:
            print(" ", j["kind"], j["url"], e)

    latest_updated = ""
    for job, res in parsed_ok:
        if res["updated"] and res["updated"] > latest_updated:
            latest_updated = res["updated"]
        kind = job["kind"]
        cc = job["cc"]

        if kind == "TC_c":
            entry = mayor.setdefault(cc, {"districts": {}})
            entry.update({
                "title": res["title"],
                "seats": res["seats"],
                "sent": res["sent"],
                "total": res["total"],
                "updated": res["updated"],
                "cands": res["cands"],
            })
        elif kind == "TC_d":
            entry = mayor.setdefault(cc, {"districts": {}})
            entry["districts"][job["dc"]] = {
                "name": job["dname"],
                "sent": res["sent"],
                "total": res["total"],
                "cands": res["cands"],
            }
        elif kind == "T_c":
            area_name = res["title"]
            # Clean title like "臺北市 直轄市議員選舉 第1選舉區 候選人得票數" -> "第1選舉區"
            m = re.search(r"(第\d+選舉區(?:\([^)]+\))?)", area_name)
            short_area = m.group(1) if m else area_name
            councilor[cc].append({
                "prefix": job["prefix"],
                "y": job["y"],
                "areaName": short_area,
                "fullTitle": area_name,
                "voterType": job["voterType"],
                "depts": job["depts"],
                "seats": res["seats"],
                "womenSeats": res["womenSeats"],
                "sent": res["sent"],
                "total": res["total"],
                "updated": res["updated"],
                "cands": res["cands"],
            })
        elif kind == "TD":
            town_code = cc + job["dc"]
            town_mayor[town_code] = {
                "countyCode": cc,
                "deptCode": job["dc"],
                "name": job["dname"],
                "title": res["title"],
                "seats": res["seats"],
                "sent": res["sent"],
                "total": res["total"],
                "updated": res["updated"],
                "cands": res["cands"],
            }
        elif kind == "T_r":
            town_code = cc + job["dc"]
            m = re.search(r"(第\d+選舉區(?:\([^)]+\))?)", res["title"])
            short_area = m.group(1) if m else res["title"]
            town_rep.setdefault(town_code, []).append({
                "prefix": job["prefix"],
                "y": job["y"],
                "areaName": short_area,
                "fullTitle": res["title"],
                "seats": res["seats"],
                "womenSeats": res["womenSeats"],
                "sent": res["sent"],
                "total": res["total"],
                "updated": res["updated"],
                "cands": res["cands"],
            })
        elif kind == "TV":
            dl = job["dc"] + job["vc"]
            villages_by_county[cc][dl] = {
                "name": job["vname"],
                "distName": job["dname"],
                "deptCode": job["dc"],
                "liCode": job["vc"],
                "sent": res["sent"],
                "total": res["total"],
                "updated": res["updated"],
                "cands": res["cands"],
            }

    # Sort councilor & townRep lists by y
    for cc in councilor:
        councilor[cc].sort(key=lambda x: x["y"])
    for tc in town_rep:
        town_rep[tc].sort(key=lambda x: (x["prefix"], x["y"]))

    # Build villages overview & county-level village stats
    party_list: list[str] = []
    party_idx_map: dict[str, int] = {}
    overview_items: dict[str, list] = {}
    village_county_stats: dict[str, dict] = {}

    for cc, vmap in sorted(villages_by_county.items()):
        total_v = len(vmap)
        rep_v = 0
        done_v = 0
        party_leads: dict[str, int] = {}
        for dl, vobj in vmap.items():
            vc_full = cc + dl
            sent = vobj["sent"]
            total = vobj["total"]
            if sent > 0:
                rep_v += 1
            if total > 0 and sent >= total:
                done_v += 1
            total_votes = sum(c["votes"] for c in vobj["cands"])
            if sent > 0 and total_votes > 0:
                lead = leading_cand(vobj["cands"])
                pname = lead["party"]
                if pname not in party_idx_map:
                    party_idx_map[pname] = len(party_list)
                    party_list.append(pname)
                p_idx = party_idx_map[pname]
                party_leads[pname] = party_leads.get(pname, 0) + 1
                overview_items[vc_full] = [p_idx, sent, total, lead["votes"], lead["pct"], lead["name"]]
            else:
                overview_items[vc_full] = [-1, sent, total, 0, 0, ""]

        village_county_stats[cc] = {
            "totalVillages": total_v,
            "reportingVillages": rep_v,
            "completedVillages": done_v,
            "partyLeads": party_leads,
        }

    hash_input = json.dumps(
        {
            "mayor": mayor,
            "councilor": councilor,
            "townMayor": town_mayor,
            "townRep": town_rep,
            "villageCountyStats": village_county_stats,
            "overview_items": overview_items,
        },
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    data_hash = hashlib.sha256(hash_input).hexdigest()[:16]

    summary_path = RES_DIR / "summary.js"
    if args.skip_if_unchanged and summary_path.exists():
        try:
            old_txt = summary_path.read_text(encoding="utf-8")
            m = re.match(r'^window\.__VOTE_LOAD__\("res:summary",(.*)\);?\s*$', old_txt, re.S)
            if m:
                old_obj = json.loads(m.group(1))
                if old_obj.get("meta", {}).get("dataHash") == data_hash:
                    print(f"No vote changes detected (dataHash={data_hash}); skipped writing.")
                    return
        except Exception:
            pass

    for cc, vmap in sorted(villages_by_county.items()):
        write_vote_js(
            VIL_RES_DIR / f"{cc}.js",
            f"res:tv:{cc}",
            {
                "countyCode": cc,
                "updated": latest_updated,
                "villages": vmap,
            },
        )

    tw_tz = datetime.timezone(datetime.timedelta(hours=8))
    now_str = datetime.datetime.now(tw_tz).strftime("%Y-%m-%d %H:%M:%S")
    if not latest_updated:
        latest_updated = "最終計票結果 (100%)"
    summary_payload = {
        "meta": {
            "fetchedAt": now_str,
            "cecUpdated": latest_updated,
            "dataHash": data_hash,
            "source": CEC_BASE + "zh-TW/indexM.html",
            "counts": kind_counts,
            "errors": len(errors),
        },
        "mayor": mayor,
        "councilor": councilor,
        "townMayor": town_mayor,
        "townRep": town_rep,
        "villageCountyStats": village_county_stats,
    }
    write_vote_js(summary_path, "res:summary", summary_payload)
    write_vote_js(
        RES_DIR / "villages-overview.js",
        "res:tv:overview",
        {
            "updated": latest_updated,
            "parties": party_list,
            "items": overview_items,
        },
    )

    # Completeness summary
    m_sent = sum(v["sent"] for v in mayor.values())
    m_tot = sum(v["total"] for v in mayor.values())
    m_unfin = [cc for cc, v in mayor.items() if v["sent"] < v["total"]]
    c_unfin = [f"{cc}:{a['y']}" for cc, arr in councilor.items() for a in arr if a["sent"] < a["total"]]
    tm_unfin = [tc for tc, v in town_mayor.items() if v["sent"] < v["total"]]
    tr_unfin = [f"{tc}:{a['y']}" for tc, arr in town_rep.items() for a in arr if a["sent"] < a["total"]]
    tv_unfin = [f"{cc}{dl}" for cc, vm in villages_by_county.items() for dl, v in vm.items() if v["sent"] < v["total"]]
    print(f"Completeness: mayor={m_sent}/{m_tot} unfin={m_unfin}, councilor_unfin={len(c_unfin)}, tm_unfin={len(tm_unfin)}, tr_unfin={len(tr_unfin)}, tv_unfin={len(tv_unfin)}")
    print(
        f"Done! summary.js + villages-overview.js + {len(villages_by_county)} county village files written. "
        f"CEC updated={latest_updated}, dataHash={data_hash}, errors={len(errors)}"
    )


if __name__ == "__main__":
    main()
