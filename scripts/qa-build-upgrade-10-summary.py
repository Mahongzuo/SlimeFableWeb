"""Check the three production runs together, rejecting partial or stale results."""

from pathlib import Path
import json

out = Path("qa/evidence/build-upgrade/worlds")
sites = json.loads((out / "sites.json").read_text("utf8"))
bundle = next(Path("dist/assets").glob("home-*.js"))
results = {}
for part, ids in (
    ("23", [r["id"] for r in sites["regions"] if r["n"] in (2, 3)]),
    ("145", [r["id"] for r in sites["regions"] if r["n"] in (1, 4, 5)]),
    ("stars", list(sites["stars"])),
):
    log = (out / f"final-{part}.log").read_text("utf8")
    assert bundle.name in log and "finished [] []" in log
    mode = "star" if part == "stars" else "atlas"
    for name in ids:
        assert "exit " + name + " " in log, name
        key = mode + "-" + name.replace("/", "-")
        path = out / (key + ".json")
        assert path.stat().st_mtime >= bundle.stat().st_mtime, name
        row = json.loads(path.read_text("utf8"))
        assert row["exit"]["ok"] and row["upper"]["ok"], name
        assert not any((row["issues"], row["upper"]["issues"], row["exit"]["issues"])), name
        assert len(row["trace"]) == 5 and row["scans"] == 16
        if mode == "atlas":
            assert "restored" in row["exit"]
        else:
            assert row["fluid"][0] > 0
        for shot in ("inside", "upper", "outside"):
            photo = out / f"{key}-{shot}.jpg"
            assert photo.stat().st_mtime >= bundle.stat().st_mtime and photo.stat().st_size > 5000
        results[name] = {
            "route": path.name,
            "camera": row["scans"] + 1,
            "exitZ": row["exit"]["pos"][2],
            "floorY": row["upper"]["pos"][1],
            "restoredMeshAndPlantCounts": row["exit"].get("restored"),
        }
assert len(results) == len(sites["regions"]) + len(sites["stars"])
totals = {
    "build": bundle.name,
    "districts": len(sites["regions"]),
    "planets": len(sites["stars"]),
    "camera": sum(v["camera"] for v in results.values()),
    "photos": len(results) * 3,
}
print(totals)
(out / "summary.json").write_text(
    json.dumps(dict(**totals, results=results), indent=2, ensure_ascii=False), "utf8"
)
