// A travelling surveyor in a short indigo coat, with a shoulder satchel and
// bamboo hat. The moving instances share the city's depth and directional light.
function surveyorMeshes() {
  const body = new MB();
  function roundPart(mesh, x, y, z, rx, ry, rz, mat) {
    mesh.mat = mat;
    const rows = [];
    for (let j = 0; j <= 10; j++) {
      const phi = (PI * j) / 10 - PI / 2,
        row = [];
      for (let i = 0; i <= 18; i++) {
        const a = (i * TAU) / 18,
          nx = cos(phi) * cos(a),
          ny = sin(phi),
          nz = cos(phi) * sin(a);
        row.push(mesh.v(x + rx * nx, y + ry * ny, z + rz * nz, nx / rx, ny / ry, nz / rz));
      }
      rows.push(row);
    }
    for (let j = 1; j < rows.length; j++)
      for (let i = 1; i < rows[j].length; i++)
        mesh.quad(rows[j - 1][i - 1], rows[j - 1][i], rows[j][i], rows[j][i - 1]);
  }
  roundPart(body, 0, 1.13, 0, 0.23, 0.35, 0.15, M.JADE);
  body.lathe(
    [
      [0.21, 0.67, M.JADE],
      [0.225, 0.71],
      [0.18, 0.99],
      [0.195, 1.04, M.WOOD],
      [0.195, 1.09],
    ],
    { seg: 16 },
  );
  roundPart(body, 0, 1.58, 0, 0.124, 0.162, 0.12, M.SCREEN);
  body.lathe(
    [
      [0.035, 1.67, M.WOOD],
      [0.32, 1.69, M.OCHRE],
      [0.31, 1.72],
      [0.13, 1.8],
      [0.04, 1.85],
      [0, 1.86],
    ],
    { seg: 28 },
  );
  body.mat = M.WOOD;
  body.tube(
    [
      [-0.18, 1.42, 0.08, 0.028],
      [0.08, 1.1, 0.16, 0.03],
      [0.2, 0.95, 0.065, 0.03],
    ],
    7,
  );
  body.box(0.13, 0.8, -0.06, 0.29, 1.01, 0.13, 0.026);
  const arm = new MB(),
    leg = new MB();
  arm.mat = M.JADE;
  arm.tube(
    [
      [0, 0, 0, 0.098],
      [0, -0.19, 0.025, 0.082],
      [0, -0.35, -0.055, 0.076],
    ],
    12,
  );
  roundPart(arm, 0, -0.38, -0.057, 0.056, 0.075, 0.054, M.SCREEN);
  leg.mat = M.GREEN;
  leg.tube(
    [
      [0, 0, 0, 0.104],
      [0, -0.33, -0.025, 0.085],
      [0, -0.68, 0.015, 0.06],
    ],
    12,
  );
  leg.mat = M.WOOD;
  leg.box(-0.073, -0.76, -0.146, 0.073, -0.656, 0.06, 0.025);
  return [body.build(), arm.build(), leg.build()];
}

function createWalker(world, upload) {
  const start = world.avatarStart,
    data = new Float32Array(world.inst, start * 48, 5 * 12);
  let enabled = false,
    x = 0,
    y = 0,
    z = 0,
    heading = 0,
    stride = 0,
    swing = 0;
  function setPart(slot, xx, yy, zz, pitch) {
    const o = slot * 12,
      c = cos(heading),
      s = sin(heading),
      sy = sin(-heading * 0.5),
      cy = cos(heading * 0.5);
    const sp = sin(pitch * 0.5),
      cp = cos(pitch * 0.5);
    data[o] = x + xx * c - zz * s;
    data[o + 1] = enabled ? y + yy : -1000;
    data[o + 2] = z + xx * s + zz * c;
    data[o + 4] = cy * sp;
    data[o + 5] = sy * cp;
    data[o + 6] = -sy * sp;
    data[o + 7] = cy * cp;
  }
  function pose() {
    const angle = sin(stride) * swing,
      bob = abs(sin(stride)) * swing * 0.038;
    setPart(0, 0, bob, 0, 0);
    for (let i = 0; i < 2; i++) {
      const sign = i ? 1 : -1;
      setPart(1 + i, sign * 0.226, 1.38 + bob, 0, sign * angle * 0.63);
      setPart(3 + i, sign * 0.105, 0.766 + bob, 0, -sign * angle * 0.72);
    }
    upload(start * 48, data);
  }
  function step(xx, zz) {
    // Probe the centre and the shoulder width. A stair can raise the feet by
    // one riser per substep; a wall or an open drop keeps the player on this side.
    let floorY = y;
    for (const [ox, oz] of [
      [0, 0],
      [0.23, 0],
      [-0.23, 0],
      [0, 0.23],
      [0, -0.23],
    ]) {
      surfaceAt(xx + ox, zz + oz, y + 1.02);
      const h = COL[0] - CLEAR;
      if (h - y > 0.36 || y - h > 0.74 || COL[1] - max(y, h) < 1.86) return false;
      if (!ox && !oz) floorY = h;
    }
    x = xx;
    y = floorY;
    z = zz;
    return true;
  }
  function camera(yaw, pitch) {
    const cp = cos(pitch),
      sy = sin(yaw),
      cw = cos(yaw),
      eye = y + 1.5;
    let distance = 0.1;
    for (let d = 0.12; d <= 4.21; d += 0.1) {
      const xx = x - sy * cp * d,
        zz = z + cw * cp * d,
        yy = eye - sin(pitch) * d;
      surfaceAt(xx, zz, yy);
      if (yy < COL[0] - 0.52 || yy > COL[1] - 0.13) break;
      distance = d;
    }
    F[CX] = x - sy * cp * distance;
    F[CY] = eye - sin(pitch) * distance;
    F[CZ] = z + cw * cp * distance;
    F[YAW] = yaw;
    F[PIT] = pitch;
    F[VX] = F[VY] = F[VZ] = 0;
  }
  return {
    get active() {
      return enabled;
    },
    get state() {
      return { x, y, z, enabled };
    },
    enter(door) {
      enabled = true;
      x = door ? door.laneX : 14;
      z = door ? door.laneZ : 28;
      surfaceAt(x, z, door ? door.y + 1 : COURT.floor + 1);
      y = COL[0] - CLEAR;
      heading = door ? atan2(-door.dx, door.dz) : 0;
      stride = swing = 0;
      F[RESET] = 1;
      pose();
      camera(heading, -0.13);
    },
    exit() {
      if (enabled) {
        enabled = false;
        pose();
        F[RESET] = 1;
      }
    },
    move(dt, yaw, pitch, forward, right, fast) {
      const norm = max(1, hypot(forward, right)),
        speed = fast ? 6.2 : 3.25;
      const dx = ((sin(yaw) * forward + cos(yaw) * right) * speed * dt) / norm,
        dz = ((-cos(yaw) * forward + sin(yaw) * right) * speed * dt) / norm;
      const ox = x,
        oz = z,
        n = max(1, ceil(hypot(dx, dz) / 0.12));
      if (dx || dz)
        for (let i = 0; i < n; i++) {
          if (!step(x + dx / n, z + dz / n)) {
            if (dx) step(x + dx / n, z);
            if (dz) step(x, z + dz / n);
          }
        }
      const distance = hypot(x - ox, z - oz);
      if (distance > 0.0001) heading += angd(atan2(x - ox, oz - z), heading) * (1 - exp(-16 * dt));
      stride += distance * 3.1;
      swing = mix(swing, distance > 0.0001 ? 1 : 0, 1 - exp(-12 * dt));
      pose();
      camera(yaw, clamp(pitch, -0.82, 0.39));
    },
  };
}
