import { L as houseL, tx as houseTx } from '../../i18n/locale';
export const yardHint = (kind: string) =>
  houseTx(
    kind === 'yard-platform'
      ? houseL(
          '从干岸拖出矩形，最多 21 × 21 米。重合部分不重复计费。',
          'Drag a rectangle from dry land, up to 21 × 21 m. Shared tiles are billed once.',
        )
      : houseL(
          '点干地或栈台摆放，茶桌旁留空放坐垫。',
          'Tap dry ground or a platform. Leave space beside a tea table for a cushion.',
        ),
  );
export const gateLabel = (locked: boolean) =>
  houseTx(locked ? houseL('恢复自动开门', 'Auto gates') : houseL('锁定现有院门', 'Lock current gates'));
