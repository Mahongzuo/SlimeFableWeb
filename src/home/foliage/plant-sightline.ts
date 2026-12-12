// A world-space slope, not a scale. Project the entire plant from its root so
// leaves and petals always choose the same side of the viewing corridor.
export const plantSightline = `
vec2 sightlineLean(vec3 root, vec4 actor, float spread, float height) {
  if (actor.w <= 0.) return vec2(0.);
  vec2 line = cameraPosition.xz - actor.xz;
  float len2 = dot(line,line);
  if (len2 <= .08 || len2 >= 144.) return vec2(0.);
  vec2 delta = root.xz - actor.xz;
  float along = dot(delta,line);
  float len = sqrt(len2);
  // Include stems that lean in from just behind the eye or the contact point.
  if (along <= -.12*len || along >= len2+.28*len) return vec2(0.);
  vec2 side = vec2(-line.y,line.x)/len;
  float lateral = dot(delta,side);
  float r = spread + clamp(actor.w,.22,.52);
  if (abs(lateral) >= r) return vec2(0.);
  // Ease through the centre instead of snapping left/right when orbiting.
  float split = lateral / sqrt(lateral*lateral + .000324);
  float overlap = 1. - smoothstep(.24*r,r,abs(lateral));
  float depth = along/len;
  float t = clamp(along/len2,0.,1.);
  float foreground = smoothstep(-.12,.12,depth) * smoothstep(-.28,.02,len-depth);
  float sightY = mix(actor.y+.18,cameraPosition.y,t) - root.y;
  float low = 1. - smoothstep(height*.72,height+.32,sightY);
  return side*split*overlap*foreground*low*smoothstep(-.62,-.12,sightY)
            * (1.-smoothstep(64.,144.,len2))*smoothstep(.08,.65,len2);
}
`;
