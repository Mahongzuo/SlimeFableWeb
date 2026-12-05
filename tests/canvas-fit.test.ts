import test from 'node:test';
import assert from 'node:assert/strict';
import {fitFont} from '../src/home/paper';

function context(widthOf: (text: string) => number) {
  let font = '';
  const g = {
    measureText: (text: string) => ({width: widthOf(text)}),
  } as CanvasRenderingContext2D;
  Object.defineProperty(g, 'font', {
    get: () => font,
    set: (value: string) => { font = value; },
  });
  return {g, font: () => font};
}

test('fitFont keeps a line that already fits inside the board', () => {
  const {g, font} = context(() => 290);
  assert.equal(fitFont(g, '史莱姆史书', 58, 700, 'serif', 300), 58);
  assert.equal(font(), '700 58px serif');
});

test('fitFont shrinks a longer line to the available width', () => {
  const {g, font} = context(() => 532);
  assert.equal(fitFont(g, 'Candied hawthorn', 64, 700, 'sans', 432), 51);
  assert.equal(font(), '700 51px sans');
});
