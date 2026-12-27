// Shared corrections for the five embedded discs. Upstream snapshots stay read-only.
export function stableComposite(source, replace) {
  // The half-resolution AO grid lands on full-resolution depth texel edges.
  // Reproject each depth on its own pixel ray, including the normal stencil
  // and the spiral. Otherwise a one-row rounding change tilts a whole scanline.
  source = replace(source,
    `vec3 posAt(vec2 uv){ return viewPosAt(uv, textureLod(tDepth, uv, 0.0).r); }
void main(){
  float d = textureLod(tDepth, vUv, 0.0).r;
  if (isSky(d)) { gl_FragColor = vec4(1.0, 1e6, 0.0, 1.0); return; }
  vec3 P = viewPosAt(vUv, d);
  float dist = -P.z;
  vec3 px = posAt(vUv + vec2(uTexel.x, 0.0)) - P, nx = P - posAt(vUv - vec2(uTexel.x, 0.0));
  vec3 py = posAt(vUv + vec2(0.0, uTexel.y)) - P, ny = P - posAt(vUv - vec2(0.0, uTexel.y));`,
    `vec2 depthCenter(vec2 uv){
  vec2 size = vec2(textureSize(tDepth, 0));
  return (clamp(floor(uv*size), vec2(0.0), size-1.0) + 0.5) / size;
}
vec3 posAt(vec2 uv){
  vec2 center = depthCenter(uv);
  return viewPosAt(center, textureLod(tDepth, center, 0.0).r);
}
void main(){
  vec2 origin = depthCenter(vUv);
  float d = textureLod(tDepth, origin, 0.0).r;
  if (isSky(d)) { gl_FragColor = vec4(1.0, 1e6, 0.0, 1.0); return; }
  vec3 P = viewPosAt(origin, d);
  float dist = -P.z;
  vec3 px = posAt(origin + vec2(uTexel.x, 0.0)) - P, nx = P - posAt(origin - vec2(uTexel.x, 0.0));
  vec3 py = posAt(origin + vec2(0.0, uTexel.y)) - P, ny = P - posAt(origin - vec2(0.0, uTexel.y));`);
  // At a clamped viewport edge a neighbour can coincide with the center.
  source = replace(source, 'vec3 N = normalize(cross(dx, dy));',
    `vec3 normal = cross(dx, dy);
  vec3 N = normal * inversesqrt(max(dot(normal, normal), 1e-24));`);
  source = replace(source, 'vec3 Q = posAt(vUv + off);', 'vec3 Q = posAt(origin + off);');
  return replace(source, `  float f = floor(uTime*30.0 + 0.5);
  float g1 = hash13(vec3(px, mod(f, 997.0))) - 0.5;
  float g2 = hash13(vec3(px*1.37 + 17.0, mod(f, 983.0))) - 0.5;
  float lum = dot(c, vec3(0.299,0.587,0.114));
  c += (g1 + g2)*0.5*0.019*(1.0 - lum*0.75);
`, '');
}

export function stablePaving(source, replace) {
  source = replace(
    source,
    '  m.alb *= 1.0 + (nz2(uv*1.7) - 0.5)*0.2*lodFade(px, 0.12);',
    '  m.alb *= 1.0 + (nz2(uv*1.7) - 0.5)*0.2*lodFade(px, 0.038);',
  );
  return replace(
    source,
    '  m.h = (1.0 - joint)*0.012*lf + (id - 0.5)*0.008;',
    `  // Keep relief continuous at the joints and in metres. The AA joint
  // and LOD weights are view dependent and must not enter screen derivatives.
  m.h = 0.009 * smoothstep(mortar*0.45, mortar + 0.026, min(e.x, e.y));`,
  );
}

export function stableTerrain(source, replace) {
  return replace(source, `  vec3 N = bumpN(N0, vW, acc.h, 1.0);
  vec3 V = normalize(cameraPosition - vW);`, `  vec3 V = normalize(cameraPosition - vW);
  // Fade undersampled relief after differentiating, leaving colour and true shadows intact.
  float relief = smoothstep(0.06, 0.24, abs(dot(V, N0))) * (1.0 - smoothstep(0.11, 0.42, px));
  vec3 N = bumpN(N0, vW, acc.h, relief);`);
}

export function stableShadowSampling(source, replace) {
  source = replace(source, '#define TAP(MAP, R, U, V) texture(MAP, vec3(base + vec2(U, V)*(R), z))', `
// The shadow projection is orthographic. Its rows are the scaled light axes.
// Follow the receiver plane in light space even when the PCF tap is off-center.
vec2 receiverDepthSlope(mat4 matrix, vec3 normal){
  vec3 x = vec3(matrix[0].x, matrix[1].x, matrix[2].x);
  vec3 y = vec3(matrix[0].y, matrix[1].y, matrix[2].y);
  vec3 z = vec3(matrix[0].z, matrix[1].z, matrix[2].z);
  float depthScale = length(z);
  float facing = dot(normal, z)/max(depthScale, 1e-8);
  float safeFacing = (facing < 0.0 ? -1.0 : 1.0)*max(abs(facing), 0.20);
  return -2.0*depthScale/safeFacing * vec2(dot(normal,x)/dot(x,x), dot(normal,y)/dot(y,y))
    * smoothstep(0.10, 0.28, abs(facing));
}
float sampleReceiver(sampler2DShadow map, vec2 tap, vec2 uv, float depth, vec2 slope){
  return texture(map, vec3(tap, clamp(depth + dot(tap - uv, slope), 0.0, 1.0)));
}
#define TAP(MAP, R, U, V) sampleReceiver(MAP, base + vec2(U, V)*(R), uv, z, slope)`);
  return replace(
    source,
    'float z = clamp(sc.z + uShadowBias.SWZ, 0.0, 1.0); float s = 0.0; PCF9(MAP, uShadowRes.SWZ) res = s;',
    'vec2 slope = receiverDepthSlope(uShadowMat[I], N); float bias = uShadowBias.SWZ; float footprint = dot(abs(slope), vec2(uShadowRes.SWZ * 0.55)); float z = sc.z + bias + sign(bias)*footprint; float s = 0.0; PCF9(MAP, uShadowRes.SWZ) res = s;',
  );
}

export function stableWater(source, replace) {
  source = replace(source, 'float ownDist(vec3 P)', `// The scene copy packs colour and depth together. Colour can be filtered,
// but interpolating raw depth across a silhouette invents a reflection hit.
float sceneDepth(vec2 uv){
  ivec2 size = textureSize(uScene, 0);
  ivec2 p = clamp(ivec2(floor(uv * vec2(size))), ivec2(0), size - 1);
  return texelFetch(uScene, p, 0).a;
}
float ownDist(vec3 P)`);
  source = replace(source, 'viewDist(uv, here.a)', 'viewDist(uv, sceneDepth(uv))');
  source = replace(source, 'viewDist(uvR, bgS.a)', 'viewDist(uvR, sceneDepth(uvR))');
  source = replace(source, `  const float e = 1.0/384.0;
  float c = nz(p);
  return vec2(nz(p + vec2(e, 0.0)) - c, nz(p + vec2(0.0, e)) - c)/e;`, `  // A centered difference wider than one noise texel keeps the moving slopes continuous.
  const float e = 1.0/160.0;
  return vec2(nz(p + vec2(e, 0.0)) - nz(p - vec2(e, 0.0)),
              nz(p + vec2(0.0, e)) - nz(p - vec2(0.0, e)))/(2.0*e);`);
  source = replace(source, '    float jit = ign(gl_FragCoord.xy);\n    t += step_*jit;', '    t += step_*0.5;');
  source = replace(source, 'float d = texture(uScene, s).a;', 'float d = sceneDepth(s);');
  source = replace(source, 'viewDist(sm, texture(uScene, sm).a)', 'viewDist(sm, sceneDepth(sm))');
  source = replace(source, '          refl = mix(skyR, texture(uScene, s).rgb, edge.x*edge.y);', `          vec2 tap = (0.85 + min(t*0.024, 3.0)) / uRes;
          vec3 reflection = (texture(uScene, s + tap).rgb + texture(uScene, s - tap).rgb
            + texture(uScene, s + vec2(tap.x,-tap.y)).rgb + texture(uScene, s + vec2(-tap.x,tap.y)).rgb)*0.25;
          float confidence = edge.x*edge.y*(1.0 - smoothstep(22.0, 100.0, t));
          refl = mix(skyR, reflection, confidence);`);
  source = replace(source, '  float a2 = 0.0009 + min(px*0.012, 0.03);', `  // A sun glint narrower than the wave normals covered by a pixel shimmers.
  // Broaden it by the sampled normal variance instead of clipping its peak.
  vec3 normalDx = dFdx(N), normalDy = dFdy(N);
  float variance = max(dot(normalDx, normalDx), dot(normalDy, normalDy));
  float roughness = 0.018 + min(px*0.024, 0.12);
  float a2 = sqrt(roughness*roughness + min(variance*0.65, 0.022));`);
  return source;
}

// Volume 3 only. Keep both screen LODs on the same pattern and integrate its
// narrow bars over a pixel instead of sampling hundreds of subpixel edges.
export function stablePalace(name, source, replace) {
  // The shared shader reserves 50–62 for skyscrapers and illuminated signs.
  const screen = 63;
  if (name === 'streets.js') {
    // The 9.2 cm tubes cross the tessellated hip at grazing angles. Their
    // centreline has a different flare on the upper roof. Bake into the hip.
    const start = source.indexOf('  // Painted brackets and individual tiled ribs');
    const end = source.indexOf('\n}\nfunction shikumen(c)', start);
    if (start < 0 || end < 0) throw Error('Upstream changed: principal roofs');
    return source.slice(0,start) + source.slice(end);
  }
  if (name === 'kit.js') {
    source = replace(source, 'g.style(style);\n  const n = seg * 4;', `const ribbed = style.m === M.ROOF_JP && style.c[0] > .85 && steps === 7;
  g.style(ribbed ? {...style, p:1} : style);
  const n = seg * 4;`);
    // Use eave distance for every ring so a rib runs all the way to the ridge.
    source = replace(source, 'const len = Math.hypot(b[0] - a[0], b[2] - a[2]);\n      g.quad(a, b, c, e,',
      `const len = ribbed ? 2 * (Math.floor(i / seg) % 2 ? D : W) / seg : Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (ribbed && i % seg === 0) u = 0;
      g.quad(a, b, c, e,`);
    // Homogeneous U prevents a bend at each triangle diagonal on a tapering
    // roof. Quantise numerator and denominator together (aMat.y is UNORM8).
    return replace(source, '      u += len;\n    }\n  }\n  // eave edge', `      if (ribbed) {
        const ratio = Math.floor(i / seg) % 2 ? topD / D : topW / W;
        for (let j = 0; j < 4; j++) {
          const v = g.n - 4 + j, t = (k + (j < 2 ? 0 : 1)) / steps;
          const q = Math.max(1,Math.round(255 * (1 + (ratio-1) * t))) / 255;
          g.uvs[v*2] *= q;
          g.mat[v*4+1] = q;
        }
      }
      u += len;
    }
  }
  // eave edge`);
  }
  if (name === 'palace.js') {
    const start = source.indexOf('    if (l === 0)\n      for (let j = 0; j < 5; j++)');
    const end = source.indexOf('  for (let a of signs)\n    for (let b of signs) beam(g, brass', start);
    if (start < 0 || end < 0) throw Error('Upstream changed: palace lattice');
    // The gallery repeats every six local metres. Share edges between
    // modules instead of overlapping the top and side faces at each seam.
    source = replace(source.slice(0,start) + '  }\n' + source.slice(end),
      '6.02, 0.89, 4.8', '6, 0.89, 4.8');
    source = replace(source, '6.01, 3.5, 0.32', '6, 3.5, 0.32');
    source = replace(source, '6.04, 0.24, 3.22', '6, 0.24, 3.22');
    source = replace(source, '6.04, 0.21, 0.19', '6, 0.21, 0.19');
    source = replace(source, '[-2.8, 0, 2.8]', '[-2.74, 0, 2.74]');
    return replace(source,
      'box(g, dark, 0, 1.37, 0.08, 1.7, 3.29, 0.04);',
      `box(g, S(dark.c, ${screen}), 0, 1.37, 0.08, 1.7, 3.29, 0.04);`);
  }
  source = replace(source, 'Surf surface(int id,', `
float barIntegral(float t, float w){
  return floor(t)*w + min(fract(t), w);
}
float lattice(float t, float span, float width){
  return (barIntegral(t+(width+span)*.5,width)-barIntegral(t+(width-span)*.5,width))/span;
}
Surf surface(int id,`);
  source = replace(source, '  switch (id) {', `  switch (id) {
    case ${screen}: {
      vec2 period = vec2(.176,.18);
      vec2 q = (obj.xy-vec2(.088,1.58))/period;
      vec2 fp = max(fwidth(q),vec2(.001));
      float x = lattice(q.x,fp.x,.029/.176);
      float y = lattice(q.y,fp.y,.029/.18);
      s.alb = mix(mix(base,vec3(.43,.026,.012),x),vec3(.16,.052,.018),y);
      float edge = min(abs(obj.y-1.68),abs(obj.y-4.39));
      float diagonal = abs(edge - abs(fract(q.x)-.5)*.28);
      float gilt = (1.-smoothstep(.008,.022+px,diagonal)) * lf(px,.092);
      s.alb = mix(s.alb,vec3(.98,.53,.073),gilt);
      s.rough = mix(.58,.36,gilt);
      s.metal = gilt*.7;
    } break;`);
  // A 29 cm tile needs multiple pixels before its highlight can be resolved.
  // The baked-in random roughness also needs filtering after the relief fades.
  source = replace(source, 'float cu = uv.x/0.29;', `if (param > .001) {
        uv.x /= param;
        px = max(length(vec2(dFdx(uv.x),dFdy(uv.x))),length(vec2(dFdx(uv.y),dFdy(uv.y))));
      }
      float cu = param > .001 ? (uv.x-.30)/.34+.5 : uv.x/.29;`);
  source = replace(source, 'float fade = lf(px, 0.22);',
    'float fade = 1.0 - smoothstep(0.028, 0.105, px);');
  source = replace(source, 'float cover = smoothstep(0.62, 0.38, c);',
    'float cover = 1.0 - smoothstep(0.38, 0.62, c);');
  source = replace(source, 's.h = (prof*0.055 + (1.0 - rowF)*0.024)*fade;',
    's.h = prof*0.055 + (1.0 - rowF)*0.024;');
  source = replace(source, 's.rough = 0.34 + 0.2*v;', `s.rough = mix(0.56, 0.34 + 0.2*v, fade);
      if (param > .001) {
        float span = max(.001,fwidth(cu));
        float rib = mix(lattice(cu-.5,span,.092/.34),.092/.34,smoothstep(.20,.50,span));
        s.alb = mix(s.alb,vec3(.98,.49,.042),rib);
        s.metal = .58*rib;
        s.rough = mix(s.rough,.32,rib);
      }`);
  return replace(source, 'vec3 Nb = abs(s.h) > 0.0 ? bumpN(N, vW, s.h, 1.0) : N;',
    `float relief = id == \${F(M.ROOF_JP)} ? (1.0-smoothstep(.014,.060,px))*smoothstep(.06,.24,abs(dot(N,V))) : 1.0;
  vec3 Nb = abs(s.h) > 0.0 ? bumpN(N, vW, s.h, relief) : N;`);
}
