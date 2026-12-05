// Ground and blades sample the same broad strokes, independent of LOD.
export const meadowPalette = /* glsl */ `
float meadowBank(vec2 p){
  return .5+.29*sin(p.x*.39+sin(p.y*.52)*1.7)+.21*cos(p.y*.78-p.x*.26);
}
float meadowBand(vec2 p){
  return .5+.5*sin(p.x*.17+.8*sin(p.y*.12))*cos(p.y*.15);
}
vec3 meadowPigment(float light){
  return mix(vec3(.069,.172,.102),vec3(.234,.327,.112),light);
}
`;
