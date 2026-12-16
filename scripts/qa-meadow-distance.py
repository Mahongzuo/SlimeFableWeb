"""python scripts/qa-meadow-distance.py before|after|dist home|islands|atlas|stars|relocated|habitat|perf|audit [ids ...]"""

import base64, json, sys, re, pathlib, threading, http.server, subprocess, statistics

root = pathlib.Path(__file__).resolve().parents[1]
tag, mode, *selection = sys.argv[1:]
site = root / "dist" if tag == "dist" else root / "qa/shots/meadow-distance" / tag
out = root / "qa/evidence/meadow-distance" / tag
out.mkdir(parents=True, exist_ok=True)


def audit():
    """Verify the two frozen builds and pool raw frames, not per-run percentiles."""
    from PIL import Image

    before = out.parent / "before"
    summary = {}
    regions = re.findall(
        r"world-slices/vol\d+/([\w-]+)",
        (root / "docs/world-atlas/regions.md").read_text("utf8"),
    )
    stars = re.findall(
        r"    id: '(.+)',\s+name: '.+',\s+cluster:",
        (root / "src/star/catalog.ts").read_text("utf8"),
    )
    assert len(set(regions)) == 40 and len(set(stars)) == 30

    def read(folder, key):
        return json.loads((folder / (key + ".json")).read_text("utf8"))

    def pale_samples(path):
        with Image.open(path) as im:
            assert im.size == (1600, 780)
            pixels = im.load()

            def measure(xs, ys):
                count = total = 0
                for x in xs:
                    for y in ys(x):
                        r, g, b = pixels[x, y]
                        total += 1
                        count += r > 170 and g > 170 and b > 115 and g - r < 40
                return {"pixels": total, "palePercent": round(count * 100 / total, 2)}

            return {
                "left": measure(range(365, 452), lambda x: range(494, 546)),
                "courts": measure(
                    range(963, 1100),
                    lambda x: range((7 * x + 9) // 10 - 307, (7 * x + 9) // 10 - 290),
                ),
                "trees": measure(range(1300, 1450), lambda x: range(515, 580)),
            }

    for folder in [before, out]:
        for suite in ["home", "atlas", "stars", "islands", "relocated"] + (
            [] if folder == before else ["habitat", "perf"]
        ):
            assert read(folder, suite + "-errors") == [], (suite, folder)
        for asset in [
            "match",
            "cliff-house",
            "crystal-palace",
            "cangque",
            "four-harbors",
            "atlantis",
            "relocated",
            "expansion",
            *regions,
            *stars,
        ]:
            with Image.open(folder / (asset + ".jpg")) as im:
                im.load()
                low, high = im.getextrema()[1]
                assert high - low > 40, asset
        barren = []
        for key in stars:
            phase, name, samples = read(folder, key)
            assert phase == "walk" and key == name and len(samples) == 4
            assert samples[-1][0] == 1 and samples[-1][2] == 0, key
            if samples[0][1]:
                assert all(s[2] > 0 for s in samples[:3]), key
            else:
                assert all(s[1] == 0 and s[2] == 0 for s in samples), key
                barren.append(key)
        assert set(barren) == {"mercury", "venus", "io", "uranus", "pluto"}
        summary[folder.name] = {
            "paleSamples": pale_samples(folder / "match.jpg"),
            "noGrass": barren,
        }
    assert len(read(out, "habitat")) == 9
    summary["regions"] = {}
    for i, key in enumerate(regions):
        vol, weights, rings, x, z = read(out, key)
        old = read(before, key)
        assert old[0] == vol and old[3:] == [x, z], key
        assert rings == [[-2, -1, 24, 33], [21, 32, 52, 78], [52, 78, 94, 142]], key
        summary["regions"][key] = {
            "volume": vol,
            "cameraTarget": [x, z],
            "meanDensePeak": weights[i % 8],
        }
    summary["timings"] = {}
    for quality in ["medium", "high"]:
        result = {}
        for build in ["before", "after"]:
            frames = []
            for test in ["perf", "perf2", "perf3"]:
                sample = read(out, test)[quality][build]
                assert sample["quality"] == quality and sample["buffer"] == [1600, 780]
                frames.extend(sum(sample["runs"], []))
            assert len(frames) == 900
            result[build] = {
                "frames": len(frames),
                "mean": statistics.mean(frames),
                "p95": sorted(frames)[854],
            }
        result["changePercent"] = {
            name: round((result["after"][name] / result["before"][name] - 1) * 100, 2)
            for name in ["mean", "p95"]
        }
        summary["timings"][quality] = result
    (out.parent / "audit.json").write_text(
        json.dumps(summary, indent=2), encoding="utf8"
    )
    print(summary["timings"])


if mode == "audit":
    assert tag == "after"
    audit()
    sys.exit(0)


class Files(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def translate_path(self, path):
        rel = pathlib.Path(super().translate_path(path)).relative_to(pathlib.Path.cwd())
        f = self.server.site / rel
        return str(f if f.is_file() else root / "public" / rel)


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128


server = Server(("127.0.0.1", 0), Files)
server.site = site
threading.Thread(target=server.serve_forever, daemon=True).start()
errors = []
from playwright.sync_api import sync_playwright

pw = sync_playwright().start()
b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
home = mode in ("home", "perf", "relocated", "habitat")


def visit(host):
    p = b.new_page(
        viewport={"width": 1600 if home else 960, "height": 780 if home else 540}
    )
    p.on(
        "console",
        lambda m: (
            errors.append(m.text[:2500])
            if m.type == "error"
            and ("Shader Error" in m.text or "VALIDATE_STATUS" in m.text)
            else None
        ),
    )
    save = dict(v=1, quality="medium", homeWeather="clear", homeClockMinute=760)
    if mode == "relocated":
        save["life"] = {
            "home": {
                "expansions": [{"id": "exp-e-n", "theme": "meadow", "unlockedAt": 1}]
            }
        }
    if mode == "habitat":
        save["life"] = {
            "home": {
                "expansions": [
                    dict(id=id, theme=theme, unlockedAt=1)
                    for id, theme in zip(
                        ["exp-w-s", "exp-w-m", "exp-w-n", "exp-n-w"],
                        ["meadow", "farmland", "coast", "jiangnan"],
                    )
                ]
            }
        }
    p.add_init_script(
        "Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify("
        + json.dumps(save)
        + "));"
    )
    p.on("pageerror", lambda m: errors.append(str(m)[:500]))
    p.goto(
        "http://127.0.0.1:%d/index.html?date=0925" % host.server_port,
        wait_until="domcontentloaded",
    )
    e = p.evaluate
    p.wait_for_function(
        "window.__slime?.ready&&__app.pipeline.time>1.3&&__game.state==='play'",
        timeout=155000,
    )
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    print(
        e(
            """async () => {
              Object.assign(window, {
                app: __app,
                g: __game,
                s: __slime,
                a: __game.atlas,
                o: __game.oceanAdventure,
              });
              g.ui.setImmersive(true, false);
              await g.sportsPark.ready;
              app.director.setTime(780);
              app.director.mode = 'clear';
              app.director.update(app.director.weather.time + 360);
              __homeCalib.setInstantExposure(true);
              app.ctx.onUpdate(() => {
                if (window.pose && !a.active) {
                  app.camera.position.fromArray(pose[0]);
                  app.camera.lookAt(...pose[1]);
                  app.camera.updateMatrixWorld();
                }
              });
              return [...document.scripts].map((t) => t.src);
            }"""
        )
    )

    climate = e(
        "()=>{const w=app.director.weather;return [app.director.target,w.cover,w.wet,app.director.sky.season]}"
    )
    print("climate", climate, flush=True)
    assert climate[0] == "clear" and max(climate[1:3]) < 0.001
    return p


p = visit(server)
e = p.evaluate


def shot(name):
    p.screenshot(path=out / (name + ".jpg"), type="jpeg", quality=93)
    if errors:
        print(errors[:2], flush=True)


def report(name, data):
    (out / (name + ".json")).write_text(
        json.dumps(data, ensure_ascii=False, indent=1), encoding="utf8"
    )
    print(name, str(data)[:200], flush=True)


def freeze(p):
    e = p.evaluate

    e(
        """() => {
          app.renderer.setAnimationLoop(null);
          g.ui.dismissKeysHint();
          window.gl = app.renderer.getContext();
          window.frames = (n = 1) => {
            for (let i = 0; i < n; i++) app.step(1 / 60);
          };
          window.ox = g.sportsPark.courts[0].x - 20;
          s.teleport([21, s.world.terrain(21, 77) + 0.15, 77]);
          window.far = [
            [2, 20, 76],
            [52, 1, 76],
          ];
          window.pose = far;
          window.setView = (v) => {
            window.pose = v;
            frames(10);
          };
          g.graphics.set('high');
          frames(24);
        }"""
    )
    p.wait_for_timeout(800)


if home:
    freeze(p)
    if mode == "habitat":
        areas = e(
            """() => {
              let f = app.ctx.grassField;
              return [...f.native, ...f.frontier.values()]
                .filter((h) => /^(preserve-meadow-(?!trail)|grass-expansion-)/.test(h.group.name))
                .map((h) => {
                  let { min, max } = h.surface.area,
                    x = (min[0] + max[0]) / 2,
                    z = (min[1] + max[1]) / 2;
                  return [h.group.name, x, h.surface.sample(x, z), z];
                });
            }"""
        )
        report("habitat", areas)
        assert len(areas) == 9
        for k, x, y, z in areas:
            e(
                """([x, y, z]) => {
                  s.teleport([x, y + 0.15, z]);
                  setView([
                    [x - 17, y + (z === 242 && x === -86 ? 46 : 19), z + 20],
                    [x, y, z],
                  ]);
                }""",
                [x, y, z],
            )
            p.wait_for_timeout(550)
            e("frames(25)")
            shot(k)
    if mode == "relocated":
        assert e("ox") == 71
        e("setView([[48,22,76],[95,1,76]])")
        shot("relocated")
        e("setView([[20,13,51],[53,1,45]])")
        shot("expansion")
    if mode == "home":
        for name, view in {
            "park": [[2, 20, 76], [52, 1, 76]],
            "match": [[5, 16, 68], [55, 0.7, 73]],
            "verge": [[32, 2.1, 91], [56, 1, 89]],
            "top": [[39, 44, 77], [48, 0, 77]],
            "edge": [[26, 1.45, 79], [39, 0.6, 85]],
        }.items():
            e("v=>setView(v)", view)
            shot(name)
        for q in ["low", "medium", "high", "ultra"]:
            e("q=>{g.graphics.set(q);setView(far)}", q)
            shot("park-" + q)
        if tag not in ("before", "pilot", "trial"):
            e("g.graphics.set('high');frames(10)")
            movie = subprocess.Popen(
                [
                    "ffmpeg",
                    "-loglevel",
                    "error",
                    "-y",
                    "-f",
                    "image2pipe",
                    "-framerate",
                    "24",
                    "-i",
                    "-",
                    "-c:v",
                    "libx264",
                    "-crf",
                    "16",
                    "-pix_fmt",
                    "yuv420p",
                    "-movflags",
                    "faststart",
                    str(out / "zoom.mp4"),
                ],
                stdin=subprocess.PIPE,
            )
            for i in range(144):
                data = e(
                    """(t) => {
                      let k = 0.5 - 0.5 * Math.cos(t * Math.PI);
                      window.pose = [
                        [30 - 38 * k, 2 + 30 * k, 82 - 16 * Math.sin(t * 4)],
                        [47, 1, 76],
                      ];
                      frames(2);
                      return app.renderer.domElement.toDataURL('image/jpeg', 0.96).split(',')[1];
                    }""",
                    i / 143,
                )
                movie.stdin.write(base64.b64decode(data))
            movie.stdin.close()
            assert movie.wait() == 0
            e(
                "app.director.weather.wind=.92;app.ctx.U.uMeadowWind.value=.8;setView(far)"
            )
            shot("wind")
            for weather, minute in [("rain", 780), ("snow", 780), ("clear", 30)]:
                print(
                    e(
                        """([m, t]) => {
                          app.director.mode = m;
                          app.director.setTime(t);
                          app.director.update(app.director.weather.time + 80);
                          setView(far);
                          frames(20);
                          return [
                            app.ctx.U.uMeadowWind.value,
                            app.ctx.grassField.native[0].group.children[0].material.uniforms.uSnow.value,
                          ];
                        }""",
                        [weather, minute],
                    )
                )
                shot(weather if minute > 50 else "night")
    if mode == "perf":
        # Isolated origins and alternating order to minimise shader warm-up and clock bias.
        other = Server(("127.0.0.1", 0), Files)
        other.site = root / "qa/shots/meadow-distance/before"
        threading.Thread(target=other.serve_forever, daemon=True).start()
        baseline = visit(other)
        freeze(baseline)
        data = {}
        for q in ("medium", "high"):
            pages = {"before": baseline, "after": p}
            samples = {key: [] for key in pages}
            info = {}
            for key, page in pages.items():
                info[key] = page.evaluate(
                    """(q) => {
                      g.graphics.set(q);
                      setView(far);
                      frames(60);
                      gl.finish();
                      return {
                        quality: g.graphics.preset,
                        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
                        shader: document.querySelector('script[type=module]').src,
                        stats: app.ctx.grassField.stats,
                        gpu: gl.getParameter(
                          gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
                        ),
                      };
                    }""",
                    q,
                )
            assert info["before"]["buffer"] == info["after"]["buffer"]
            for rep in range(30 if "stable" in selection else 10):
                for key in list(pages) if rep % 2 == 0 else list(pages)[::-1]:
                    samples[key].append(
                        pages[key].evaluate(
                            """() => {
                              let pixel = new Uint8Array(4),
                                ms = [];
                              const fence = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
                              frames(3);
                              fence();
                              for (let i = 0; i < 30; i++) {
                                let start = performance.now();
                                frames();
                                fence();
                                ms.push(performance.now() - start);
                              }
                              return ms;
                            }"""
                        )
                    )
            for key, runs in samples.items():
                values = sorted(sum(runs, []))
                info[key].update(
                    mean=statistics.mean(values),
                    p95=values[int(0.95 * len(values)) - 1],
                    runs=runs,
                )
            data[q] = info
            print(q, [(k, v["mean"], v["p95"]) for k, v in info.items()], flush=True)
        report("perf" + "".join(selection), data)
        other.shutdown()

if mode == "islands":
    for key in selection or [
        "cliff-house/quay",
        "crystal-palace/quay",
        "four-harbors/east",
        "atlantis/garden",
        "cangque/street",
    ]:
        try:
            e("k=>{window.pose=null;o.travelTo(g.anchors.byId(k))}", key)
            p.wait_for_function("!s.inputLock&&s.grounded", timeout=28000)
            p.wait_for_timeout(3700)
            if key.startswith("cliff"):
                e("s.teleport([-790,2.7,941])")
            if key.startswith(("four", "atlantis")):
                p.wait_for_function(
                    "id=>{let m=o.islands.outer.find(i=>i.map.id===id);return m.manifest&&!m.pending.size&&!m.queue.length&&!m.dirty}",
                    arg=key.split("/")[0],
                    timeout=65000,
                )
            p.wait_for_timeout(2200)
            print(
                key,
                e(
                    """() => {
                      const [px, py, pz] = s.position,
                        f = app.ctx.grassField;
                      let best = 0,
                        chosen = null;
                      let fields = f.native.filter(
                        (h) =>
                          h.surface.area.min[0] < px + 90 &&
                          h.surface.area.max[0] > px - 90 &&
                          h.surface.area.min[1] < pz + 90 &&
                          h.surface.area.max[1] > pz - 90,
                      );
                      for (let h of fields) {
                        for (let c of h.surface.cells) {
                          if (Math.hypot(c.x - px, c.z - pz) > 80) continue;
                          let w = 0;
                          for (let x = -6; x <= 6; x += 3)
                            for (let z = -6; z <= 6; z += 3) w += f.magicCover(c.x + x, c.z + z);
                          if (w > best) {
                            best = w;
                            chosen = [c.x, c.y, c.z];
                          }
                        }
                      }
                      if (!chosen) chosen = [px, py, pz];
                      let [x, y, z] = chosen;
                      window.pose = [
                        [x - 16, y + 32, z + 30],
                        [x, y, z],
                      ];
                      return { fields: fields.length, best: best / 25, chosen, range: f.stats.range };
                    }"""
                ),
            )
            p.wait_for_timeout(580)
            shot(key.split("/")[0])
            if tag == "after":
                e(
                    """() => {
                      let [x, y, z] = pose[1];
                      window.pose = [
                        [x + (z > 1100 ? 12 : -14), y + (z > 1100 ? 14 : 8), z + 16],
                        [x, y, z],
                      ];
                    }"""
                )
                p.wait_for_timeout(650)
                shot(key.split("/")[0] + "-low")
        except Exception as ex:
            errors.append([key, str(ex)[:180]])
if mode == "atlas":
    cities = re.findall(
        r"world-slices/vol\d+/([\w-]+)",
        pathlib.Path("docs/world-atlas/regions.md").read_text(encoding="utf8"),
    )
    print(cities)
    e("window.realFrame=a.ctx.atlasFrame")
    for city in selection or cities:
        try:
            e(
                "v=>{a.ctx.atlasFrame=realFrame;if(a.stage)a.stage.spectate=false;if(!a.visitCity(v))throw Error(v)}",
                city,
            )
            p.wait_for_function(
                "v=>a.active&&!a.loading&&a.region?.id.endsWith('/'+v)&&s.grounded",
                arg=city,
                timeout=110000,
            )
            report(
                city,
                e(
                    r"""() => {
                      let st = a.stage,
                        mask = st.world.terrain.grass,
                        sc = 4096 / (a.region.n === 5 ? 7168 : 4480),
                        f = mask.BYTES_PER_ELEMENT === 1 ? 255 : 1;
                      let vals = [],
                        best = -1,
                        x,
                        z;
                      for (let t of st.world.ctx) {
                        let n = 0,
                          sum = 0,
                          dense = 0,
                          peak = 0;
                        for (let u = 300; u < (a.region.n === 5 ? 3460 : 2160); u += 8)
                          for (let v = -u * 0.41; v < u * 0.41; v += 8) {
                            const m =
                              mask[
                                Math.floor((t.c * u + t.s * v) * sc + 2048) +
                                  Math.floor((-t.s * u + t.c * v) * sc + 2048) * 4096
                              ] / f;
                            n++;
                            sum += m;
                            dense += m > 0.4;
                            peak = Math.max(m, peak);
                            if (t === st.world.ctx[a.region.i] && u > 600 && u < 1900 && m > 0.01) {
                              let w = 0;
                              for (let A = -24; A <= 24; A += 6)
                                for (let B = -24; B <= 24; B += 6)
                                  w +=
                                    mask[
                                      Math.floor((t.c * (u + A) + t.s * (v + B)) * sc + 2048) +
                                        Math.floor((-t.s * (u + A) + t.c * (v + B)) * sc + 2048) * 4096
                                    ] / f;
                              w -= Math.hypot(u - 1350, v) * 0.014;
                              if (w > best) {
                                best = w;
                                x = u;
                                z = v;
                              }
                            }
                          }
                        vals.push([+(sum / n).toFixed(3), +(dense / n).toFixed(3), +peak.toFixed(2)]);
                      }
                      let rings = [];
                      st.scene.traverse((m) => {
                        if (m.material?.uniforms?.uCamDisc)
                          rings.push(m.material.uniforms.uRange.value.toArray());
                      });
                      if (!x) {
                        x = 1350;
                        z = 0;
                      }
                      if (x) {
                        let y = a.terrain.height(x, z),
                          group = st.world.wedges[a.region.i].group;
                        a.ctx.atlasFrame = () => true;
                        st.spectate = true;
                        const to = (p) =>
                          new st.T.Vector3(...p).applyQuaternion(group.quaternion).add(group.position);
                        st.camera.fov = 48;
                        st.camera.updateProjectionMatrix();
                        let tight = /\/(shanghai|brazil|las-vegas|seattle)$/.test(a.region.id);
                        st.camera.position.copy(to(tight ? [x + 11, y + 48, z - 17] : [x - 30, y + 28, z + 24]));
                        st.camera.lookAt(to([x, y, z]));
                        for (let j = 0; j < 3; j++) st.drawFrame(a.time);
                      }
                      return [a.region.n, vals, rings, x, z];
                    }"""
                ),
            )
            p.wait_for_timeout(220)
            shot(city)
        except Exception as ex:
            errors.append([city, str(ex)[:250]])

if mode == "stars":
    ids = re.findall(
        r"    id: '(.+)',\s+name: '.+',\s+cluster:",
        pathlib.Path("src/star/catalog.ts").read_text(encoding="utf8"),
    )
    print(len(ids))
    e(
        """async () => {
          window.v = g.stars;
          await v.pad.ready;
          app.renderer.setAnimationLoop(null);
          window.draw = async (n = 3) => {
            for (let i = 0; i < n; i++) {
              app.step(0.034);
              await new Promise((r) => setTimeout(r, 20));
            }
          };
          await draw();
        }"""
    )
    for pid in selection or ids:
        try:
            result = e(
                """async (id) => {
                  v.open();
                  v.atlasUI.open(id);
                  let preset = v.atlasUI.g.p;
                  v.atlasUI.action('close');
                  await v.land(preset);
                  if (v.phase !== 'landing') return [v.phase, v.error];
                  v.elapsed = 5.99;
                  await draw(8);
                  const w = v.walker;
                  let data = [];
                  for (let d of [7, w.ground.r * 0.85, w.ground.r * 1.41, w.ground.r * 3.3]) {
                    v.zoom = d;
                    v.pitch = 0.53;
                    v.yaw = 0.52;
                    await draw(3);
                    let live = 0,
                      total = 0;
                    v.scene.traverse((m) => {
                      if (m.name === 'meadow-grass') {
                        total++;
                        if (m.visible && m.parent.visible) live += m.geometry.instanceCount;
                      }
                    });
                    data.push([+v.opticsState.globeZoom.toFixed(2), total, live]);
                  }
                  return [v.phase, w.ground.p.id, data];
                }""",
                pid,
            )
            report(pid, result)
            if result[0] == "walk":
                e("v.zoom=v.walker.ground.r*.85;draw(4)")
                shot(pid)
                if pid in ["sun", "jiangnan", "jade", "ice", "nile", "wheat"]:
                    e("v.zoom=v.walker.ground.r*2.1;draw(5)")
                    shot(pid + "-orbit")
            else:
                errors.append(result)
            e("v.home();draw(2)")
        except Exception as ex:
            errors.append([pid, str(ex)[:280]])
            break

b.close()
pw.stop()
server.shutdown()
report(mode + "-errors", errors)
assert not errors, errors[:3]
