// Dewdrop air taxi. Local -Z is the nose. The starboard door faces the passenger.
export function helix(stage: any) {
  const { T } = stage;
  const root = new T.Group(),
    rotor = new T.Group(),
    fan = new T.Group(),
    door = new T.Group();
  root.name = 'Dewdrop 09';
  root.add(rotor, fan, door);
  rotor.position.set(0, 2.99, 0);
  fan.position.set(0.19, 2.04, 4.78);
  const ink = 0x183045,
    petrol = 0x095568,
    mint = 0x12bbaa,
    ivory = 0xfff1c7;
  const honey = 0xffac32,
    coral = 0xf45733,
    steel = 0x7897a1;
  const tau = Math.PI * 2;
  // Bake each rigid assembly to one indexed vertex-colour mesh.
  // Match the atlas HDR pass. Broad sky reflections keep the enamel and
  // the instrument bezels readable when a wedge turns away from the sun.
  function finish(window: boolean) {
    return new T.ShaderMaterial({
      vertexColors: true,
      transparent: window,
      depthWrite: !window,
      side: window ? T.DoubleSide : T.FrontSide,
      uniforms: { sun: stage.G?.uSunDir ?? { value: new T.Vector3(0.3, 0.9, 0.2) } },
      vertexShader: `
        varying vec3 tint,n,w;
        void main(){
          tint=color;
          n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
          w=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
        }`,
      fragmentShader: `
        varying vec3 tint,n,w;
        uniform vec3 sun;
        void main(){
          vec3 N=normalize(n), V=normalize(cameraPosition-w), R=reflect(-V,N);
          float rim=pow(clamp(1.-abs(dot(N,V)),0.,1.),3.);
          float stripe=smoothstep(.90,1.,1.-abs(R.y+.24*R.x-.48));
          float day=smoothstep(-.2,.2,sun.y);
          float reflection=pow(max(0.,dot(R,sun)),38.);
          vec3 sky=vec3(.52,.86,1.);
          vec3 sheen=sky*(rim*.38+stripe*.115)+vec3(1.,.82,.51)*reflection*.68;
          float light=.75+.38*N.y+.6*max(dot(N,sun),0.)+.18*smoothstep(.36,.4,N.y);
          vec3 enamel=tint*light+sheen;
          ${
            window
              ? 'gl_FragColor=vec4(tint*.65+sheen*2.,.13+rim*.38+stripe*.2);'
              : 'gl_FragColor=vec4(enamel*mix(.54,1.,day),1.);'
          }
        }`,
    });
  }
  const paint = finish(false),
    glass = finish(true);
  const depth = new T.MeshDepthMaterial();
  const cast = new Set<any>();
  const xyz: number[] = [],
    normals: number[] = [],
    rgb: number[] = [],
    indices: number[] = [];
  const v = (...p: number[]) => new T.Vector3(...p);
  const Y = v(0, 1, 0);
  function piece(geo: any, c: number, x = 0, y = 0, z = 0) {
    const offset = xyz.length / 3,
      col = new T.Color(c),
      { position, normal } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      xyz.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z);
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      rgb.push(col.r, col.g, col.b);
    }
    for (let i = 0; i < (geo.index?.count ?? position.count); i++)
      indices.push(offset + (geo.index?.getX(i) ?? i));
    geo.dispose();
  }
  function bake(parent: any, mat = paint) {
    const g = new T.BufferGeometry();
    for (const [key, data] of [
      ['position', xyz],
      ['normal', normals],
      ['color', rgb],
    ] as const) {
      g.setAttribute(key, new T.Float32BufferAttribute(data, 3));
      data.length = 0;
    }
    g.setIndex(indices.slice());
    indices.length = 0;
    const m = new T.Mesh(g, mat);
    parent.add(m);
    if (mat === paint) {
      stage.world.shadows.register(m, depth, 3);
      cast.add(m);
    }
    return m;
  }
  function bulb(c: number, x: number, y: number, z: number, a: number, b = a, d = a) {
    piece(new T.SphereGeometry(1, 24, 14).scale(a, b, d), c, x, y, z);
  }
  function rod(c: number, a: number[], b: number[], radius: number, end = radius, n = 10) {
    const axis = v(...b).sub(v(...a)),
      mid = v(...a).lerp(v(...b), 0.5);
    const g = new T.CylinderGeometry(end, radius, axis.length(), n);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y, axis.normalize()));
    piece(g, c, mid.x, mid.y, mid.z);
  }
  function trim(c: number, r: number, ...points: number[][]) {
    const path = new T.CatmullRomCurve3(points.map((p) => v(...p)));
    piece(new T.TubeGeometry(path, points.length * 4, r, 7, false), c);
  }
  function hoop(c: number, x: number, y: number, z: number, r: number, w: number) {
    piece(new T.TorusGeometry(r, w, 10, 36).rotateY(Math.PI / 2), c, x, y, z);
  }
  // Continuous hull bands share the same seam rings. Cross sections are [height, radius, depth, centre Z].
  const hull = [
    [0.39, 0.04, 0.08, 0.04],
    [0.5, 0.72, 1.14, 0.04],
    [0.72, 1.02, 1.55, -0.03],
    [0.84, 1.1, 1.67, -0.07],
    [0.92, 1.13, 1.71, -0.07],
    [1.04, 1.15, 1.72, -0.07],
    [1.09, 1.14, 1.7, -0.07],
    [1.09, 0.01, 0.01, -0.07],
  ];
  function band(a: number[], b: number[], c: number, lo = 0, hi = tau, n = 40) {
    const p: number[] = [],
      ix: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = lo + ((hi - lo) * i) / n;
      for (const [y, r, d, z] of [a, b]) p.push(r * Math.sin(t), y, z - d * Math.cos(t));
      const k = 2 * i;
      if (i) ix.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    piece(g, c);
  }
  hull.slice(1).forEach((row, i) => band(hull[i], row, [ink, petrol, mint, ivory, honey, ink, petrol][i]));
  bulb(mint, 0, 1.54, 0.86, 1.075, 1.01, 1.02);
  bulb(petrol, 0, 1.6, 0.45, 0.94, 0.84, 0.48);
  bulb(ink, 0, 1.14, -0.49, 0.69, 0.09, 0.81);
  // Dashboard, gold-trimmed flight instruments and seat back.
  bulb(petrol, 0, 1.43, 0.075, 0.57, 0.46, 0.13);
  bulb(ink, 0, 1.22, -1.32, 0.57, 0.17, 0.19);
  for (let j = -1; j <= 1; j++) {
    bulb(honey, j * 0.24, 1.3, -1.2, 0.097, 0.096, 0.048);
    bulb(0x73efe3, j * 0.24, 1.3, -1.17, 0.076, 0.076, 0.041);
  }
  bulb(ink, 0, 2.32, 0.03, 1.06, 0.18, 1.37);
  bulb(ivory, 0, 2.41, 0.04, 1.09, 0.21, 1.4);
  bulb(mint, 0, 2.54, 0.29, 0.76, 0.22, 0.89);
  rod(ink, [0, 2.65, 0], [0, 2.97, 0], 0.24, 0.125);
  rod(honey, [0, 2.78, 0], [0, 2.87, 0], 0.2);
  for (const k of [-1, 1]) {
    // Curved floats, boarding step and shock struts.
    const x = k * 1.03;
    trim(ink, 0.087, [x, 0.33, -1.89], [x, 0.12, -1.55], [x, 0.09, -0.65], [x, 0.09, 1.27], [x, 0.18, 1.68]);
    bulb(honey, x, 0.33, -1.89, 0.092);
    for (const j of [-1, 1]) {
      rod(steel, [x, 0.11, j * 0.99], [k * 0.68, 0.71, j * 0.72], 0.067);
      rod(petrol, [x, 0.12, j * 0.99], [k * 0.87, 0.39, j * 0.87], 0.092);
      rod(ivory, [x, 0.09, j * 0.81], [x, 0.09, j * 1.16], 0.095);
    }
    trim(
      honey,
      0.05,
      [k * 0.9, 0.66, -1],
      [k * 1.37, 0.48, -0.86],
      [k * 1.4, 0.47, -0.42],
      [k * 1.38, 0.48, 0.06],
      [k * 0.95, 0.7, 0.21],
    );
    // Porthole, engine vents and navigation lamps.
    bulb(ink, k * 1.025, 1.63, 0.82, 0.085, 0.42, 0.42);
    hoop(ivory, k * 1.095, 1.63, 0.82, 0.36, 0.045);
    bulb(0x155578, k * 1.09, 1.63, 0.82, 0.063, 0.31, 0.31);
    bulb(0xa4f1f2, k * 1.145, 1.74, 0.71, 0.018, 0.064, 0.105);
    for (let i = 0; i < 4; i++) {
      const z = 1.34 + i * 0.09;
      const vent = (y: number) => [
        k * 1.075 * Math.sqrt(1 - ((y - 1.54) / 1.01) ** 2 - ((z - 0.86) / 1.02) ** 2),
        y,
        z,
      ];
      trim(ink, 0.03, vent(1.42), vent(1.59), vent(1.78));
    }
    for (let j = 0; j < 8; j++) {
      bulb(
        honey,
        k * 1.134,
        1.63 + 0.36 * Math.sin((j * tau) / 8),
        0.82 + 0.36 * Math.cos((j * tau) / 8),
        0.022,
      );
    }
    // Curled wing pin on the rear cowling.
    for (let i = 0; i < 3; i++) {
      const y = 1.8 + i * 0.082;
      trim(
        ivory,
        0.033,
        [k * 0.12, y, 1.86 - i * 0.028],
        [k * 0.28, y + 0.025, 1.815 - i * 0.03],
        [k * (0.4 + 0.05 * i), y + 0.072, 1.75 - i * 0.06],
      );
    }
    bulb(ink, k * 0.51, 0.91, -1.61, 0.206, 0.194, 0.135);
    bulb(0xffe493, k * 0.51, 0.91, -1.697, 0.149, 0.14, 0.095);
    bulb(k > 0 ? 0x3cffac : coral, k * 1.077, 2.362, 0.13, 0.099, 0.075, 0.11);
    trim(ivory, 0.054, [k * 0.81, 1.05, -1.29], [k * 0.84, 1.69, -1.28], [k * 0.68, 2.31, -0.98]);
    rod(petrol, [k * 1.12, 1.04, 0.15], [k * 0.99, 2.33, 0.15], 0.074);
    rod(ink, [k * 0.48, 2.32, 1.02], [k * 0.48, 2.32, 1.63], 0.154, 0.128);
    rod(steel, [k * 0.48, 2.32, 1.47], [k * 0.48, 2.32, 1.59], 0.146);
  }
  bulb(honey, 0, 1.93, 1.81, 0.157, 0.157, 0.073);
  bulb(0x3bede9, 0, 1.93, 1.86, 0.111, 0.111, 0.05);
  // Tapered boom with painted chevrons and a shrouded tail fan.
  const stations = [1.35, 2.34, 2.53, 2.76, 2.95, 4.17];
  const boom = (z: number) => [0, 1.45 + 0.165 * (z - 1.35), z];
  const width = (z: number) => 0.42 - (z - 1.35) * 0.089;
  stations
    .slice(1)
    .forEach((z, i) =>
      rod(
        [petrol, ivory, coral, ivory, mint][i],
        boom(stations[i]),
        boom(z),
        width(stations[i]),
        width(z),
        16,
      ),
    );
  for (const k of [-1, 1]) {
    bulb(honey, k * 0.62, 1.79, 3.37, 0.86, 0.064, 0.32);
    bulb(coral, k * 1.36, 1.87, 3.38, 0.08, 0.2, 0.28);
  }
  hoop(petrol, 0, 2.04, 4.78, 0.66, 0.159);
  for (const k of [-1, 1]) hoop(ivory, k * 0.137, 2.04, 4.78, 0.66, 0.046);
  bulb(coral, 0, 2.85, 4.88, 0.098, 0.129, 0.122);
  rod(ink, [-0.18, 2.04, 4.78], [0.24, 2.04, 4.78], 0.123);
  bulb(honey, 0.25, 2.04, 4.78, 0.093);
  bake(root);
  for (let i = 0; i < 6; i++)
    piece(new T.BoxGeometry(0.055, 0.117, 0.38).translate(0, 0, 0.29).rotateX((i * tau) / 6), honey);
  bake(fan);
  // Sliding side window opens above the step. The other pane stays fixed.
  const panes = [hull[6], [1.64, 1.17, 1.75, -0.07], [2.04, 1.07, 1.54, -0.04], [2.31, 1, 1.34, 0.01]];
  function windowPanel(parent: any, lo: number, hi: number) {
    panes.slice(1).forEach((p, i) => band(panes[i], p, 0x55ddec, lo, hi, 16));
    bake(parent, glass);
  }
  windowPanel(root, -1.72, 0.785);
  windowPanel(door, 0.785, 1.72);
  trim(petrol, 0.044, [0.81, 1.09, -1.28], [1.08, 1.09, -0.65], [1.135, 1.09, 0.15]);
  rod(ivory, [1.17, 1.34, -0.31], [1.17, 1.34, -0.05], 0.032);
  bake(door);
  bulb(ink, 0, 0.015, 0, 0.32, 0.132, 0.32);
  bulb(honey, 0, 0.107, 0, 0.219, 0.095, 0.219);
  for (let j = 0; j < 4; j++) {
    const angle = (j * tau) / 4;
    for (const [a, b, c, w] of [
      [0.19, 0.63, steel, 0.113],
      [0.63, 3.37, ink, 0.224],
      [3.37, 3.53, ivory, 0.224],
      [3.53, 3.89, honey, 0.224],
    ]) {
      piece(new T.BoxGeometry(b - a, 0.05, w).translate((b + a) / 2, 0, 0).rotateY(angle), c);
    }
  }
  bake(rotor);
  const streaks = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.15,
    color: 0xffedbf,
    depthWrite: false,
    side: T.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const arc = new T.Mesh(
      new T.RingGeometry(3.56, 3.88, 32, 1, (i * tau) / 4 + 0.04, 0.92).rotateX(-Math.PI / 2),
      streaks,
    );
    rotor.add(arc);
  }
  const wash = new T.InstancedMesh(
    new T.OctahedronGeometry(0.061),
    new T.MeshBasicMaterial({ color: 0xffebac, transparent: true, opacity: 0.85, depthWrite: false }),
    44,
  );
  wash.frustumCulled = false;
  root.add(wash);
  const puff = new T.Object3D();
  return {
    root,
    animate(t: number, open: number, alt: number) {
      door.position.set(0.13 * open, 0, 1.34 * open);
      rotor.rotation.y = t * 18;
      fan.rotation.x = -t * 24;
      wash.visible = alt < 5;
      if (wash.visible) {
        for (let i = 0; i < wash.count; i++) {
          const f = (t * 1.28 + i * 0.618) % 1,
            a = i * 2.4 + f * 1.2,
            r = 0.74 + f * 3.48;
          puff.position.set(
            r * Math.cos(a),
            0.25 + 0.58 * Math.sin(f * Math.PI) * (1 + (i % 3) * 0.32) - alt,
            r * Math.sin(a),
          );
          puff.rotation.set(a, t * 4, a);
          const s = Math.sin(Math.PI * f) * (1 - alt / 5);
          puff.scale.set(s * 2.45, s * 0.53, s * 0.81);
          puff.updateMatrix();
          wash.setMatrixAt(i, puff.matrix);
        }
        wash.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      root.removeFromParent();
      const list = stage.world.shadows.casters;
      for (let i = list.length - 1; i >= 0; i--) if (cast.has(list[i])) list.splice(i, 1);
      root.traverse((o) => o.geometry?.dispose());
      wash.dispose();
      wash.material.dispose();
      streaks.dispose();
      glass.dispose();
      paint.dispose();
      depth.dispose();
    },
  };
}
