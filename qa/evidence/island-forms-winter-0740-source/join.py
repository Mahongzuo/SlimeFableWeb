import subprocess, json, wave
from capture import D, names, out
from film import order, keys
import numpy as np


def cmd(*args):
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *map(str, args)],
        check=True,
    )


def make(short=False):
    tag = "island-forms-winter-0740-snow" + ("-core" if short else "")
    meta = ";FFMETADATA1\ntitle=凝露小院 · 冬日落雪 · 三人招式\n"
    paths = ""
    timeline = []
    pcm = []
    pos = 0
    for id, name in names.items():
        for k in keys(id):
            if short and k in order[id].split():
                continue
            f = D / id / k
            info = json.loads(f.with_suffix(".json").read_text(encoding="utf8"))
            N = info["frames"]
            assert info["setup"][1:] == [True, True, 460, 3, 1920, 1080], info
            moves = [x[1] for x in info["audit"][0]]
            if k == "combo":
                assert moves == [
                    "slash1",
                    "slash2",
                    "slash3",
                    "heavy" if id == "florolo" else "slash4",
                ], moves
            if k in order[id].split():
                assert any(e[1] == "enemyRelease" for e in info["audit"][1])
            paths += (
                "file '"
                + f.with_suffix(".mp4").as_posix()
                + "'\nduration "
                + str(N / 30)
                + "\n"
            )
            with wave.open(str(f.with_suffix(".wav")), "rb") as wav:
                audio = np.frombuffer(wav.readframes(wav.getnframes()), "<i2")[
                    : 1470 * N
                ].astype(float)
            assert len(audio) == 1470 * N
            peak = np.abs(audio).max()
            if peak:
                audio *= min(4, 25000 / peak)
            audio[-2205:] *= np.linspace(1, 0, 2205)
            pcm.append(audio.astype("<i2"))
            info.update(id=id, name=name, start=round(pos / 30, 3), audioPeak=int(peak))
            timeline.append(info)
            meta += f"[CHAPTER]\nTIMEBASE=1/30\nSTART={pos}\nEND={pos+N}\ntitle={name} · {info['title']}\n"
            pos += N
            if k == "intro":
                print(tag, id, info["start"])
    (D / "list.txt").write_text(paths, encoding="utf8")
    (D / "chapters.txt").write_text(meta, encoding="utf8")
    with wave.open(str(D / "mix.wav"), "wb") as wav:
        wav.setparams((1, 2, 44100, 0, "NONE", ""))
        wav.writeframes(np.concatenate(pcm).tobytes())
    file = out / (tag + ".mp4")
    cmd(
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        D / "list.txt",
        "-i",
        D / "mix.wav",
        "-f",
        "ffmetadata",
        "-i",
        D / "chapters.txt",
        "-map",
        "0:v",
        "-map",
        "1:a",
        "-map_metadata",
        "2",
        "-map_chapters",
        "2",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "160k",
        "-movflags",
        "+faststart",
        file,
    )
    cmd("-xerror", "-i", file, "-f", "null", "-")
    probe = json.loads(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_streams",
                "-show_chapters",
                "-of",
                "json",
                str(file),
            ]
        )
    )
    v, a = probe["streams"][:2]
    assert (v["width"], v["height"], int(v["nb_frames"]), v["avg_frame_rate"]) == (
        1920,
        1080,
        pos,
        "30/1",
    )
    assert (
        len(probe["chapters"]) == len(timeline)
        and abs(float(a["duration"]) - pos / 30) < 0.04
    )
    print(
        file,
        pos,
        pos / 30,
        file.stat().st_size,
        [(t["id"], t["key"]) for t in timeline if not t["audioPeak"]],
    )
    if not short:
        file.with_suffix(".json").write_text(
            json.dumps(
                dict(
                    season="冬",
                    time="07:40",
                    weather="落雪，积雪覆盖 100%",
                    fps=30,
                    frames=pos,
                    shots=timeline,
                ),
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf8",
        )


if __name__ == "__main__":
    make()
