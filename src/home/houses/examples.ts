import { houseDefault, type HouseData } from './design';
import { getFloor, suite } from './floor-plan';
export function showcase(i: number): HouseData {
  const design = {
    ...houseDefault([0, 1, 3][i]),
    width: 10,
    depth: 9,
    partition: 0,
    floors: i === 1 ? 1 : 2,
    porch: true,
    height: 3.2,
  };
  const data: HouseData = { design, items: [] };
  const lower = getFloor(data, 0);
  lower.blank = true;
  function add(kind: string, x: number, z: number, floor = 0, turn = 0) {
    data.items.push({
      kind,
      x,
      z,
      floor,
      turn,
      stored: false,
      id: 'piece-' + data.items.length,
      ...(kind === 'lamp' ? { light: 1 } : {}),
    });
  }
  if (i === 1) {
    lower.rooms.push(suite('pet-room', -2.2, -1.3, 4.8, 5.3));
    add('nest', -3.35, -2.66);
    add('bowl', -1.25, -2.48);
    add('lamp', -3.6, -0.2);
    add('bed', 3, -2.5);
    add('lamp', 1.4, -3);
    add('table', 2, 1.5);
    add('cushions', 3.5, 1.5);
  } else {
    data.design.draft!.retreat = i === 2 ? 2.4 : 1.7;
    const upper = getFloor(data, 1);
    upper.paint = i === 2 ? 3 : 0;
    upper.roof = i === 2 ? 6 : 4;
    lower.walls.push({
      id: 'tea-wall',
      axis: 'x',
      lo: -1.65,
      hi: 4.84,
      at: 0.95,
      cuts: [
        { kind: 'door', at: 1.7, size: 1.65 },
        { kind: 'window', at: 3.69, size: 1.05 },
      ],
    });
    add('table', 3.2, -1.85);
    add('cushions', 1.7, -1.85);
    add('lamp', 4.08, -3.55);
    add('screen', -0.8, -2.7);
    add('desk', 2.45, -3.35, 1);
    add('shelf', 0.45, -3.7, 1);
    add('lamp', 3.91, -3.47, 1);
    add('bed', -3.65, 2.78, 0);
    add('lamp', -2.2, 2.8);
    if (i === 2) {
      add('scrolls', 4.19, -1, 1, 1);
      add('cushions', 2.45, -1.95, 1);
    }
  }
  return data;
}
