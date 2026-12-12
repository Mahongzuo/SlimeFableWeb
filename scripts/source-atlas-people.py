"""Resolve the approved roster to bilingual Wikidata records for fact checking."""
import json
import pathlib
import time
import requests
import hashlib
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
CARD = ROOT / "tasks/cards/atlas-people"
OUTPUT = ROOT / "content/people/atlas"
OUTPUT.mkdir(parents=True, exist_ok=True)
roster = json.loads((CARD / "roster.json").read_text(encoding="utf-8"))
headers = {"User-Agent": "SlimeFableWeb/1.0 (educational atlas biography research)"}

def api(url, **params):
    cache=pathlib.Path(tempfile.gettempdir())/"slime-wikidata"
    cache.mkdir(exist_ok=True)
    file=cache/(hashlib.sha256((url+repr(params)).encode()).hexdigest()+".json")
    if file.exists():
        return json.loads(file.read_text(encoding="utf-8"))
    for attempt in range(7):
        try:
            r = requests.get(url, params=dict(format="json", **params), headers=headers, timeout=24)
            r.raise_for_status()
            result=r.json()
            file.write_text(json.dumps(result,ensure_ascii=False),encoding="utf-8")
            time.sleep(1.5)
            return result
        except (ValueError, requests.RequestException):
            if attempt == 6:
                raise
            time.sleep(2 ** attempt)

def entities(qids, props):
    result = {}
    for i in range(0, len(qids), 20):
        part = api("https://www.wikidata.org/w/api.php", action="wbgetentities", ids="|".join(qids[i:i+20]), props=props, languages="en|zh-hans|zh", sitefilter="enwiki|zhwiki")
        result.update(part["entities"])
    return result

def values(record, key):
    return [s["mainsnak"]["datavalue"]["value"] for s in record.get("claims", {}).get(key, []) if s.get("rank") != "deprecated" and "datavalue" in s["mainsnak"]]

def label(record, key="labels"):
    data = record.get(key, {})
    en = data.get("en", {}).get("value", "")
    return [data.get("zh-hans", data.get("zh", {})).get("value", en), en]

def main():
    corrected=json.loads((CARD / "source-overrides.json").read_text(encoding="utf-8"))
    ids = {}
    for lang in ("en","zh"):
        missing = [r for r in roster if r["id"] not in ids and r["id"] not in corrected]
        for i in range(0,len(missing),40):
            group = missing[i:i+40]
            res = api(f"https://{lang}.wikipedia.org/w/api.php",action="query",prop="pageprops",redirects=1,titles="|".join(r[lang] for r in group))["query"]
            redirects = {p["from"]:p["to"] for p in res.get("normalized",[]) + res.get("redirects",[])}
            pages = {p["title"]:p.get("pageprops",{}).get("wikibase_item") for p in res["pages"].values()}
            for row in group:
                name = row[lang]
                for _ in range(3):
                    name=redirects.get(name,name)
                if pages.get(name):
                    ids[row["id"]]=pages[name]
            time.sleep(1)
    resolved = [(r,ids.get(r["id"])) for r in roster if r["id"] not in corrected]
    qs = [q for _, q in resolved if q]
    detail = entities(qs, "claims|descriptions|sitelinks")
    props = ["P19", "P106", "P800", "P166", "P1303", "P135", "P69", "P937", "P27", "P641"]
    related = {v["id"] for rec in detail.values() for prop in props for v in values(rec, prop) if isinstance(v, dict) and "id" in v}
    vocabulary = entities(sorted(related), "labels")
    from urllib.parse import quote
    records = {}
    for row, q in resolved:
        if not q or not any(v.get("id") == "Q5" for v in values(detail[q], "P31")):
            print("Review identity:", row["en"], q, flush=True)
            continue
        rec = detail[q]
        item = {"qid": q, "description": label(rec, "descriptions")}
        for field, prop in zip(["birthplace","occupation","work","award","instrument","movement","school","workplace","country","sport"], props):
            item[field] = [label(vocabulary[v["id"]]) for v in values(rec, prop)[:3] if v.get("id") in vocabulary]
        for field, prop in [("born","P569"),("died","P570")]:
            vals = values(rec, prop)
            if vals:
                item[field] = int(vals[0]["time"][:5])
        photos = values(rec, "P18")
        if photos:
            item["portraitReference"] = "https://commons.wikimedia.org/wiki/File:" + quote(photos[0].replace(" ", "_"))
        item["source"] = "https://www.wikidata.org/wiki/" + q
        link = rec.get("sitelinks", {}).get("enwiki") or rec.get("sitelinks", {}).get("zhwiki")
        if link:
            item["biography"] = "https://" + link["site"][:2] + ".wikipedia.org/wiki/" + quote(link["title"].replace(" ", "_"))
        records[row["id"]] = item
    (CARD / "sources.json").write_text(json.dumps(records, ensure_ascii=False, indent=1),encoding="utf-8")
    print("Resolved",len(records),"of",len(roster), flush=True)

if __name__ == "__main__":
    main()
