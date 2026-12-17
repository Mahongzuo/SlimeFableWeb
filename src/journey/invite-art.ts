import type {Trail} from './lessons';

// Small ink drawings printed on the six invitations. Outlines intentionally
// follow the uneven silhouettes instead of enclosing a rectangular scene.
const scenes:Partial<Record<Trail,string>>={
  school:'<path fill="#6ac6be" d="M37 48 Q32 39 44 32 C48 17 61 11 73 24 Q85 31 86 44 Q80 55 55 53 Q42 53 37 48Z"/><path fill="#e1f6d3" stroke="none" d="M42 46 Q59 36 81 45 Q73 55 42 46"/><path stroke="#fff8da" stroke-width="4" d="M47 29 Q51 22 57 23"/><path stroke-width="3.5" d="M51 36v2m16-2v2"/><path fill="none" d="M57 39q2 4 5 0"/><path fill="#ffcf64" d="M83 5l3 10 9 3-9 3-3 8-3-8-8-3 8-3Z"/>',
  home:'<path fill="#fbe0a8" d="M31 48l1-21 35-13 17 14-1 21-29 3Z"/><path fill="#b75d46" d="M23 30L39 12l30-2 23 21-10-1-14-13-15 15Z"/><path fill="#95664c" d="M62 51V37q5-7 11 0v13Z"/><path fill="#639c9b" d="M38 35h9v9h-9Z"/><path fill="#698e65" d="M89 45q-11-2-3-10-4-7 5-13 11 4 9 11 11 12-11 12Z"/><path d="M93 35l-1 15"/>',
  garden:'<path fill="#f79f48" d="M43 55Q45 15 66 23Q89 37 43 55Z"/><path fill="#78a55d" d="M65 25Q52 1 64 4Q70 5 69 17Q74 1 82 7Q85 12 75 19Q94 13 91 22Q85 29 70 28Z"/><path stroke="#bd753e" d="M50 34l6 4m4 6 3 3m-17-2 3 2"/><path fill="#fff2db" d="M23 43q-9-8-2-10-1-9 6-5 7-1 4 6 8 6-3 8Z"/><path d="M26 42v9"/>',
  wild:'<path fill="#efab69" d="M38 50C25 43 36 31 35 28L32 9Q43 9 51 21L68 20Q77 7 85 9L82 29Q94 58 56 54Z"/><path fill="#fff3cd" stroke="none" d="M41 48q16-15 36 0-12 9-36 0Z"/><path stroke-width="3" d="M49 35v2m19-2v2"/><path fill="#6a493e" d="M56 41h6l-3 3Z"/><path fill="none" d="M53 46q4 3 6-2 3 5 6 2M39 41l-13-3m13 6-12 3m51-6 14-3m-14 6 13 3"/><path fill="#ca6864" d="M97 23Q84 12 93 10l4 3q9-10 8 1Z"/>',
  play:'<ellipse fill="#c9e2cb" cx="51" cy="23" rx="17" ry="21" transform="rotate(-34 51 23)"/><path stroke="#739487" stroke-width="1" d="M38 22l12-13M40 30l18-18M45 37l19-19M52 40l15-15M42 13l21 21M49 8l18 18M37 21l17 17"/><path stroke-width="5" d="M63 39l16 14"/><path stroke="#fff1be" stroke-width="2" d="M64 40l8 7"/><path fill="#fffce9" d="M73 20l19-10-2 6 7 1-5 5 7 4-20 3Z"/><path d="M79 24l11-8m-7 10 9-4"/><circle fill="#ec9968" cx="75" cy="26" r="5"/>',
  stars:'<path fill="#fff1cd" d="M55 6L31 36l25-2Z"/><path fill="#d77353" d="M61 10l20 24-20-1Z"/><path d="M58 5v37"/><path fill="#975e44" d="M26 38h65l-13 13H38Z"/><path stroke="#427e91" fill="none" d="M14 50q9-4 16-1t15 0 16 0 17 1 17-1 12 0M47 55q7-2 15 0t18 0"/><path fill="#ffd36e" d="M91 5l2 7 7 3-7 2-2 7-2-7-7-2 7-3Z"/>'
};
export function invitationArt(id:Trail){
  return '<svg aria-hidden="true" class="ad-scene" viewBox="0 0 120 60" stroke="#574d39" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="61" cy="51" rx="45" ry="5" fill="#416d59" opacity=".18" stroke="none"/>'+scenes[id]+'</svg>';
}
