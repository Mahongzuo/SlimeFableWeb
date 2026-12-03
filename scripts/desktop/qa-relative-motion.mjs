// Replay coalesced mouse and cursor-warp events without moving a system pointer.
import assert from 'node:assert/strict';

let centers = 0;
const classes = new Set();
Object.assign(globalThis, {
  isTauri: true, window: globalThis, innerWidth: 1000, innerHeight: 800,
  __TAURI_INTERNALS__: {invoke: async command => {
    assert.equal(command, 'center_game_cursor');
    centers++;
    return true;
  }},
  document: {
    hidden: false, hasFocus: () => true, querySelector: () => null,
    documentElement: {classList: {toggle: (name, on) => on ? classes.add(name) : classes.delete(name)}},
  },
});
const {setDesktopLook, desktopMouseDelta} = await import('../../src/ui/desktop-window.ts');
const move = (x, y, dx, dy) => desktopMouseDelta({clientX:x, clientY:y, movementX:dx, movementY:dy});
setDesktopLook(true);
assert(classes.has('desktop-camera-look'));
assert.deepEqual(move(500,400,-200,80), [0,0]);
for (const direction of [1,1,1,-1,-1,-1]) {
  assert.deepEqual(move(500+350*direction,400,350*direction,0), [350*direction,0]);
  // Some WebViews coalesce the recenter with the first real motion after it.
  assert.deepEqual(move(500+3*direction,402,-347*direction,2), [3*direction,2]);
}
assert.equal(centers, 7);
setDesktopLook(false);
assert(!classes.has('desktop-camera-look'));
console.log('Six consecutive edge crossings retained real motion and discarded native recenter deltas.');
