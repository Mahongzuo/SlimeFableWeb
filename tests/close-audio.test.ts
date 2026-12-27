import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contactMix, GelContact } from '../src/audio/close-contact';
import { nearby, nearLevel, voiceFor, attachWildlife, resetWildlife } from '../src/audio/close-wildlife';
import clips from '../src/audio/close-clips.json';
import library from '../src/audio/fairy-clips.json';
import { field } from '../src/home/ecology/seasons';
import { guests } from '../src/home/ecology/guests';
import { ecologyCatalog } from '../src/home/ecology/catalog';
import { setPreference } from '../src/audio/mix';

test('all seasonal guests have authored voices and the full catalog resolves to real audio', () => {
  for (const s of guests) assert.notEqual(voiceFor(s.id), voiceFor('unknown'), s.id);
  for (const s of ecologyCatalog)
    for (const key of voiceFor(s.id).sounds) assert.ok({ ...library, ...clips }[key], s.id);
  for (const name of ['adhesion', 'release', 'wildlife'])
    assert.equal(readFileSync('public/audio/close/' + name + '.ogg').toString('ascii', 0, 4), 'OggS');
  let end = 0;
  for (const [, offset, duration] of Object.values(clips)) {
    assert.ok(+offset - end > 0.09 && +duration > 0.3);
    end = +offset + +duration;
  }
  assert.equal(voiceFor('visitor-barn-swallow'), voiceFor('barn-swallow'));
  assert.equal(voiceFor('ranch-orange-tabby').sounds[0], 'kit');
  assert.equal(nearLevel(8, 8), 0);
  assert.equal(nearLevel(0.4, 8), 1);
  assert.ok(nearLevel(3, 8) > nearLevel(5, 8));
  assert.ok(contactMix(2).rate < contactMix(6).rate);
  assert.ok(contactMix(2).level < contactMix(6).level);
  for (const [speed, roll, peel] of [[0.55, 0.48, 0.32], [6.05, 0.82, 0.5]]) {
    const mix = contactMix(speed);
    assert.ok(Math.abs(20 * Math.log10(mix.level / roll) + 6) < 0.01);
    assert.ok(Math.abs(20 * Math.log10(mix.peel / peel) + 9) < 0.01);
  }
  assert.deepEqual(contactMix(80), contactMix(7));
});

test('proximity, pan, weather, reset, move and stop drive Web Audio sources', async () => {
  const frames: Function[] = [],
    sources: any[] = [];
  const tick = () => frames.splice(0).forEach((f) => f());
  const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
  const wire = {
    connect(to: any) {
      return to;
    },
    disconnect() {},
  };
  const param = () => ({
    value: 0,
    fadeAt: 0,
    cancelScheduledValues() {
      this.fadeAt = 0;
    },
    setTargetAtTime(v: number, t: number) {
      if (t > clock.currentTime) this.fadeAt = t;
      else this.value = v;
    },
  });
  const clock = {
    state: 'running',
    currentTime: 1,
    decodeAudioData: async () => ({}),
    createGain: () => ({ ...wire, gain: param() }),
    createStereoPanner: () => ({ ...wire, pan: param() }),
    createBufferSource: () => {
      const node = {
        ...wire,
        playbackRate: param(),
        connect(to: any) {
          this.g = to;
          to.connect = (dst: any) => (to.out = dst);
          return to;
        },
        start(...args: number[]) {
          this.args = args;
          sources.push(this);
        },
        stop(t: number) {
          this.stopAt = t;
        },
      };
      return node;
    },
  };
  const ctx = clock as unknown as AudioContext,
    out = wire as unknown as AudioNode;
  const original = { ...field },
    saved = globalThis.fetch;
  Object.assign(globalThis, {
    document: { hidden: false },
    requestAnimationFrame: (f: Function) => frames.push(f),
    fetch: async () => new Response('audio'),
  });
  const offer = (id: string, x: number) =>
    nearby(id, { x, y: 0, z: 0 }, [0, 0, 0], {
      matrixWorld: { elements: [1, 0, 0] },
    });
  try {
    Object.assign(field, { season: 1, hour: 12, snow: false, rain: false });
    attachWildlife(ctx, out);
    offer('ladybug', 5);
    offer('barn-owl', 1);
    await settle();
    assert.equal(sources.length, 0);
    offer('ladybug', -1);
    offer('honey-bee', 0.7);
    await settle();
    const bee = sources[0];
    assert.equal(bee.args[1], clips.buzz[1]);
    assert.ok(bee.g.out.pan.value > 0);
    assert.equal(bee.g.gain.fadeAt, 1.16);
    assert.ok(bee.g.gain.value > 0);
    offer('honey-bee', -0.6);
    offer('honey-bee', 2);
    await settle();
    assert.ok(bee.g.out.pan.value < 0);
    field.snow = true;
    tick();
    assert.ok(bee.stopAt < 1.1);
    assert.equal(bee.g.gain.value, 0);
    clock.currentTime = 12;
    offer('critter-ladybug', 1);
    await settle();
    assert.equal(sources.length, 1);
    field.season = 3;
    offer('long-tailed-tit', 1);
    await settle();
    assert.equal(sources[1].args[1], clips.tit[1]);
    clock.currentTime = 12.2;
    tick();
    assert.ok(sources[1].stopAt);
    clock.currentTime = 15;
    offer('long-tailed-tit', 1);
    await settle();
    assert.equal(sources.length, 2);
    setPreference('ambient', 0);
    clock.currentTime = 30;
    offer('long-tailed-tit', 1);
    await settle();
    assert.equal(sources.length, 2);
    setPreference('ambient', 0.48);
    offer('long-tailed-tit', 1);
    await settle();
    assert.equal(sources[2].args[1], clips.tit2[1]);
    resetWildlife();
    assert.ok(sources[2].stopAt);
    const gel = new GelContact(ctx, out);
    gel.update(true, 2);
    gel.update(false, 0);
    await settle();
    assert.equal(sources.length, 3);
    clock.currentTime = 31;
    gel.update(true, 2);
    gel.update(true, 2);
    assert.equal(sources.length, 4);
    assert.equal(sources[3].g.gain.value, contactMix(2).peel);
    clock.currentTime = 33;
    gel.update(true, 6);
    assert.notEqual(sources[3].args[1], sources[4].args[1]);
    assert.equal(sources[4].g.gain.value, contactMix(6).peel * 0.8);
    gel.update(false, 0);
    assert.ok(sources[4].stopAt < 33.08);
    setPreference('muted', true);
    clock.currentTime = 36;
    gel.update(true, 4);
    offer('long-tailed-tit', 1);
    await settle();
    assert.equal(sources.length, 5);
  } finally {
    resetWildlife();
    setPreference('muted', false);
    setPreference('ambient', 0.48);
    Object.assign(field, original);
    globalThis.fetch = saved;
    Reflect.deleteProperty(globalThis, 'document');
    Reflect.deleteProperty(globalThis, 'requestAnimationFrame');
  }
});
