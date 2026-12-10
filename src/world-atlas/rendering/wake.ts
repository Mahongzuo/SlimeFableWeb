// Two tapered ribbons sampled from actual local motion. Reset on teleport or sector change.
export function wake(T: any, scene: any) {
  const g = new T.BufferGeometry(),
    count = 17,
    vertices = new Float32Array(2 * 2 * count * 3),
    colors: number[] = [],
    indices: number[] = [];
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < count; i++) {
      const k = 2 * (j * count + i),
        a = (1 - i / (count - 1)) ** 2;
      colors.push(0.2 * a, 1.4 * a, 1.65 * a, 0.5 * a, 0.95 * a, 1.3 * a);
      if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  g.setAttribute('position', new T.BufferAttribute(vertices, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  const m = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.65,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const history: number[][] = [];
  return {
    update(on: boolean, p: number[], yaw: number) {
      if (!on || (history.length && Math.hypot(...p.map((v, i) => v - history[0][i])) > 8)) history.length = 0;
      if (on) history.unshift([...p, yaw]);
      history.length = Math.min(history.length, count);
      mesh.visible = history.length > 1;
      if (!mesh.visible) return;
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < count; i++) {
          const [x, y, z, r] = history[Math.min(i, history.length - 1)],
            d = (j ? 1 : -1) * (0.37 + 0.011 * i),
            w = 0.044 * (1 - i / count);
          for (let k = 0; k < 2; k++)
            vertices.set(
              [x + d * Math.cos(r), y + 0.36 + (k ? 1 : -1) * w, z - d * Math.sin(r)],
              ((j * count + i) * 2 + k) * 3,
            );
        }
      g.attributes.position.needsUpdate = true;
    },
    dispose() {
      g.dispose();
      m.dispose();
      mesh.removeFromParent();
    },
  };
}
