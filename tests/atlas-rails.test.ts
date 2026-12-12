import test from "node:test";
import assert from "node:assert/strict";
import {
  palaceRails,
  pathPosts,
  rialtoRails,
} from "../scripts/atlas-rails.mjs";
import {
  segments,
  height,
  dist,
} from "../src/world-atlas/series/world-slices/upstream/src/maps/vol4/survey.js";

test("the eight palace handrails are seated on the steps and reach the terrace", () => {
  const beams = new Map<number, number[][]>();
  const parts: number[][] = [];
  palaceRails(
    {},
    {
      beam(_, __, a, b) {
        beams.set(a[2], [a, b]);
      },
      box(_, __, ...data) {
        parts.push(data);
      },
      orb() {},
    },
  );
  assert.equal(beams.size, 8);
  for (const [z, [a, b]] of beams) {
    const bases = parts.filter((p) => p[2] === z && p[3] === 0.35);
    assert.equal(bases.length, 13);
    assert.equal(bases[0][0], a[0]);
    assert.equal(bases.at(-1)![0], b[0]);
    for (const [x, y, , width, h, depth] of bases) {
      const k = Math.round((x - 1183) / 0.52);
      assert.ok(Math.abs(x - 1183 - k * 0.52) + width / 2 < 0.26);
      const tread = 3 + (k + 1) * 0.15;
      assert.ok(y < tread && y + h > tread);
      const edge =
        Math.abs(z) > 10
          ? 4.5 - Math.abs(Math.abs(z) - 25)
          : Math.min(Math.abs(z) - 1.85, 7.5 - Math.abs(z));
      assert.ok(edge > depth / 2);
      const top = a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
      assert.ok(
        parts.some(
          (p) =>
            p[0] === x &&
            p[2] === z &&
            Math.abs(p[1] - y - h) < 1e-6 &&
            p[1] + p[4] >= top,
        ),
      );
    }
  }
});

test("all stepped routes support both ends of each rail exactly once, including junctions", () => {
  let count = 0;
  for (const group of segments)
    for (const s of group) {
      if (!s.steps) continue;
      count++;
      const last = {};
      const foot = new Map();
      const required = new Set();
      for (let d = 7; d < s.L - 6; d += 3)
        for (const b of [-1, 1]) {
          const f = b * (s.r - 0.16);
          if (
            group.some(
              (o) =>
                o !== s &&
                dist(o, s.x + s.dx * d - s.dz * f, s.z + s.dz * d + s.dx * f) <
                  o.r + 2,
            )
          )
            continue;
          const end = Math.min(d + 3, s.L - 4);
          for (const x of [d, end]) required.add(b * x);
          pathPosts(
            last,
            b,
            d,
            end,
            (x) => height(s, x / s.L),
            (x, y) => {
              assert.ok(!foot.has(b * x));
              assert.equal(y, height(s, x / s.L));
              foot.set(b * x, y);
            },
          );
        }
      assert.deepEqual(new Set(foot.keys()), required);
    }
  assert.equal(count, 36);
});

test("Rialto uprights meet the bank caps, interpolated deck and both arch rails", () => {
  const pillars: number[][] = [],
    rails: number[][][] = [];
  const deck = (u: number) => 2.15 + (1 - u * u) * 6.55;
  rialtoRails(
    {
      style() {},
      cylinder(...data) {
        pillars.push(data);
      },
      tube(points) {
        rails.push(points);
      },
    },
    {},
    68,
    9.2,
    deck,
  );
  assert.equal(rails.length, 2);
  for (const rail of rails) {
    assert.equal(rail.length, 37);
    for (const [x, y, z] of rail) {
      if (Math.abs(x) > 3.2 && Math.abs(x) < 5.8) continue;
      const p = pillars.find((v) => v[0] === x && v[2] === z)!;
      const t = (x / 34 + 1) * 12,
        k = Math.floor(t);
      const surface =
        Math.abs(x) >= 32.6
          ? 3.52
          : (1 + k - t) * deck(k / 12 - 1) + (t - k) * deck((k + 1) / 12 - 1);
      assert.ok(p[1] < surface && p[1] > surface - 0.05);
      assert.ok(p[1] + p[5] >= y);
    }
  }
});
