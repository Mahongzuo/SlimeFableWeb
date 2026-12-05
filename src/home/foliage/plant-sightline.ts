// Evaluate once per plant root (the same result for every vertex). Gradually
// shorten stems crossing the view of the player, especially when a wall pushes
// the camera into the meadow. Distant plants and overhead views stay intact.
export const plantSightline = `
float visiblePlantScale(vec3 root, vec4 actor, float spread, float height) {
  if (actor.w <= 0.) return 1.;
  vec2 line = cameraPosition.xz - actor.xz;
  float len2 = dot(line,line);
  if (len2 < .01 || len2 > 144.) return 1.;
  float t = clamp(dot(root.xz-actor.xz,line)/len2,0.,1.);
  vec2 offset = root.xz - (actor.xz + t*line);
  float r = spread + clamp(actor.w,.22,.52);
  float overlap = 1. - smoothstep(.20*r*r,1.65*r*r,dot(offset,offset));
  float sightY = mix(actor.y+.12,cameraPosition.y,t) - root.y;
  float low = 1. - smoothstep(height*.72,height+.32,sightY);
  return 1. - .91*overlap*low*smoothstep(-.62,-.12,sightY)
            * (1.-smoothstep(64.,144.,len2))*smoothstep(.08,.65,len2);
}
`;
