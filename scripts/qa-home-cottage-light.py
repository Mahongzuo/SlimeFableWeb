"""Compare the same view across cottage boundaries in a private headless browser."""
import argparse
import io
import json
from pathlib import Path
import runpy
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "qa/evidence"
GAME = runpy.run_path(str(ROOT / "scripts/qa-home-companions.py"))


def capture(page, name):
    image = Image.open(io.BytesIO(page.screenshot(type="png"))).convert("RGB")
    image.save(OUT / f"home-cottage-light-{name}.jpg", quality=92)
    return image


def walk_through_door(page):
    page.evaluate("view=null;s.yaw=0;place(-7.95,.1,-.85);step(15)")
    results = {}
    for key, entering in [("w", True), ("s", False)]:
        page.keyboard.down(key)
        try:
            results[key] = page.evaluate("""entering=>{
              for(let i=0;i<65;i++){
                const eye=a.camera.position.clone(), aim=a.camera.quaternion.clone();
                const previousFrames=postFrames;
                a.step(.016);
                if(g.cottage.inside===entering)return {
                  positionStep:eye.distanceTo(a.camera.position),
                  angleStep:aim.angleTo(a.camera.quaternion),
                  cameraError:a.camera.position.distanceTo(s.camPos), postFrames:postFrames-previousFrames,
                };
              }
              throw Error('Did not cross kitchen door: '+s.position);
            }""", entering)
        finally:
            page.keyboard.up(key)
        page.evaluate("step(15)")
    return results


def run(browser, base, before):
    context, page = GAME["start"](browser, base)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text)
            if message.type == "error" and "Shader Error" in message.text else None)
    if page.get_by_text('暂时不养', exact=True).is_visible():
        page.get_by_text('暂时不养', exact=True).click()
    if page.locator('dialog[open] [data-action="close"]').count():
        GAME["tap"](page, "close")
    page.add_style_tag(content=".toast,#toast{display:none!important}")
    page.keyboard.press("F3")
    page.wait_for_function("g.cottage.parts.length>=32")
    page.evaluate("""()=>{
      window.local=(x,y,z)=>[-21+x*.72,.14+y*.72,16+z*.72];
      window.place=(x,y,z)=>{s.teleport(local(x,y,z));step(3)};
      window.light=(minute,mode)=>{
        a.director.setTime(minute);a.director.mode=mode;
        a.director.update(a.director.weather.time+80);step(12);
      };
      __homeCalib.setInstantExposure(false);
      window.postFrames=0;
      const post=a.pipeline.postHook,render=post.render.bind(post);
      post.render=(args)=>{postFrames++;return render(args)};
    }""")

    prefix = "before" if before else "after"
    metrics = {}
    for label, minute, weather in [("day",790,"clear"), ("night",1320,"clear"), ("rain-dusk",1065,"rain")]:
        page.evaluate("([minute,mode])=>light(minute,mode)", [minute, weather])
        page.evaluate("""()=>{
          place(-7.95,.1,-1.38);
          look(local(-7.65,2.1,.25),local(-7.8,1.05,-5.7));
          step(24);
        }""")
        outside = capture(page, f"{prefix}-{label}-approach")
        page.evaluate("""()=>{
          window.beforePost=postFrames;
          place(-7.95,.1,-1.72);
        }""")
        at_door = capture(page, f"{prefix}-{label}-threshold")
        immediate = ImageStat.Stat(ImageChops.difference(outside, at_door)).mean
        page.evaluate("step(24)")
        inside = capture(page, f"{prefix}-{label}-interior")
        delta = ImageStat.Stat(ImageChops.difference(outside, inside)).mean
        metrics[label] = {
            "thresholdRgbDelta": immediate,
            "settledRgbDelta": delta,
            "approachLuma": ImageStat.Stat(outside.convert("L")).mean[0],
            "interiorLuma": ImageStat.Stat(inside.convert("L")).mean[0],
            "insidePostFrames": page.evaluate("postFrames-beforePost"),
        }
        assert page.evaluate("g.cottage.inside")
        page.evaluate("place(-7.95,.1,-1.38);step(9)")
        assert not page.evaluate("g.cottage.inside")

    if not before:
        assert min(v["insidePostFrames"] for v in metrics.values()) >= 27, metrics
        assert metrics["day"]["interiorLuma"] > metrics["night"]["interiorLuma"], metrics
        assert max(max(v["thresholdRgbDelta"]) for v in metrics.values()) < 18, metrics
        page.evaluate("light(790,'clear')")
        metrics["walk"] = walk_through_door(page)
        for crossing in metrics["walk"].values():
            assert crossing["cameraError"] < 1e-5 and crossing["postFrames"] == 1, crossing
            assert crossing["positionStep"] < 1 and crossing["angleStep"] < .4, crossing
        for label, pos, eye, target in [
            ("kitchen-inside", [-26.72,.215,12.31], [-26.64,2.13,13.34], [-26.95,.93,10.58]),
            ("bedroom", [-26.72,2.583,12.32], [-26.7,4.45,13.29], [-27.0,3.46,10.52]),
            ("pet-room", [-26.84,.213,19.05], [-26.65,1.75,19.53], [-27.21,.86,17.07]),
            ("tea-room", [-15.24,.215,19.09], [-15.29,1.70,19.53], [-15.2,.81,17.12]),
        ]:
            assert page.evaluate("""([pos,eye,target])=>{
              const prior=postFrames;
              s.teleport(pos);look(eye,target);step(18);
              return g.cottage.inside && g.cottage.rooms.parent===g.cottage.shell && postFrames>prior;
            }""", [pos, eye, target]), label
            capture(page, f"after-day-{label}")
    assert not errors, errors
    (OUT / f"home-cottage-light-{prefix}.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(metrics, flush=True)
    context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="http://127.0.0.1:5180/")
    parser.add_argument("--before", action="store_true")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True,
            args=["--enable-webgl", "--use-gl=angle", "--ignore-gpu-blocklist"])
        run(browser, args.base, args.before)
        browser.close()
