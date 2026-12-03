import sys, time, json, base64, subprocess, runpy, math
from pathlib import Path
from playwright.sync_api import sync_playwright
from capture import D, start, names
import wave

order = {
    "phoebe": "blade lance mirror cross saber prism wheel star comet sun",
    "guardian": "needle ridge bell flake wall shard cage fault fin crown",
    "florolo": "thorn lily crescent feather string bud current moth eclipse lotus",
}
length = dict(
    intro=2.1,
    combo=3.15,
    heavy=2.05,
    dodge=1.55,
    E=2.8,
    R=2.85,
    blade=2.12,
    lance=2.22,
    mirror=2.44,
    cross=2.53,
    saber=2.38,
    prism=2.55,
    wheel=2.97,
    star=2.78,
    comet=2.75,
    sun=3.72,
    needle=3.11,
    ridge=2.37,
    bell=3.43,
    flake=2.84,
    wall=2.92,
    shard=2.48,
    cage=3.05,
    fault=2.87,
    fin=3.04,
    crown=4.64,
    thorn=2.39,
    lily=2.58,
    crescent=2.95,
    feather=2.92,
    string=2.18,
    bud=2.75,
    current=3.38,
    moth=3.18,
    eclipse=3.15,
    lotus=4.15,
)


def keys(id):
    return ["intro", "combo", "heavy", "dodge", "E", "R"] + order[id].split() + ["Q"]


def frames(id, k):
    return round(
        30
        * (
            {"phoebe": 9.45, "guardian": 5.15, "florolo": 5.25}[id]
            if k == "Q"
            else length[k]
        )
    )


sound = runpy.run_path("scripts/record-island-forms.py")["SOUND"].replace(
    "const old=window.AudioContext;",
    """const osc=audio.createOscillator.bind(audio);audio.createOscillator=()=>{let o=osc(),start=o.start.bind(o);o.start=(when=cursor)=>start(when);return o};const old=window.AudioContext;""",
)


def run(id, mode, only):
    folder = D / id
    folder.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        b, p = start(pw, id, 960 if mode == "test" else 1920)
        j = p.evaluate
        j(Path(__file__).with_name("shot.js").read_text(encoding="utf-8-sig"))
        p.wait_for_function("!!actor.elemental.study", polling=100)
        for n, k in enumerate(keys(id)[:6] + ["Q"] + keys(id)[6:-1]):
            if only and k not in only:
                continue
            file = folder / k
            if mode == "run" and file.with_suffix(".json").exists():
                continue
            title = {
                "intro": "招式演示",
                "combo": "四段普攻",
                "heavy": "重击",
                "dodge": "闪避",
            }.get(k) or ((k + "   " if k in "ERQ" else "") + j("k=>art(k).name", k))
            setup = j("begin", [k, title, names[id], n])
            N = frames(id, k)
            print(id, k, title, setup, N, time.strftime("%H:%M:%S"), flush=True)
            if mode == "run":
                enc = subprocess.Popen(
                    [
                        "ffmpeg",
                        "-loglevel",
                        "error",
                        "-y",
                        "-f",
                        "image2pipe",
                        "-framerate",
                        "30",
                        "-c:v",
                        "mjpeg",
                        "-i",
                        "-",
                        "-vf",
                        "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p",
                        "-colorspace",
                        "bt709",
                        "-color_primaries",
                        "bt709",
                        "-color_trc",
                        "bt709",
                        "-c:v",
                        "libx264",
                        "-preset",
                        "fast",
                        "-crf",
                        "17",
                        str(file.with_suffix(".mp4")),
                    ],
                    stdin=subprocess.PIPE,
                )
            try:
                for i in range(N):
                    still = i in [
                        min(N - 1, int(N * v)) for v in [0.14, 0.34, 0.52, 0.72, 0.91]
                    ] or (k == "Q" and i % 10 == 0)
                    raw = j("tickFilm", [i, N, still or mode == "run"])
                    if raw:
                        data = base64.b64decode(raw)
                        if mode == "run":
                            enc.stdin.write(data)
                        if still:
                            (folder / f"{mode}-{k}-{i:03}.jpg").write_bytes(data)
            finally:
                if mode == "run":
                    enc.stdin.close()
                    assert enc.wait() == 0
            audit = j("audit()")
            print(audit, flush=True)
            assert (
                len(audit[0]) == (4 if k == "combo" else 0 if k == "intro" else 1)
                and not audit[3]
                and audit[-5:] == [460, 3, "snow", 1, 1]
            )
            if mode == "run":
                (folder / (k + ".events")).write_text(
                    json.dumps(j("JSON.parse(JSON.stringify(filmSounds))")),
                    encoding="utf8",
                )
                data = base64.b64decode(j(sound, N / 30))
                with wave.open(str(file.with_suffix(".wav")), "wb") as wav:
                    wav.setparams((1, 2, 44100, 0, "NONE", ""))
                    wav.writeframes(data)
                file.with_suffix(".json").write_text(
                    json.dumps(
                        dict(key=k, title=title, frames=N, audit=audit, setup=setup),
                        ensure_ascii=False,
                    ),
                    encoding="utf8",
                )
        b.close()


if __name__ == "__main__":
    run(sys.argv[1], sys.argv[2], sys.argv[3:])
