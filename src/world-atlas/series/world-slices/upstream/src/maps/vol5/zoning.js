import { bell } from './plan.js';
// Values index the city's own building catalogue. Clustering follows the local
// economic centre, not distance from the middle of the floating sector.
export function zoning(i, j, k) {
  const peak = (a, b, w, d) => bell(j, k, a, b, w, d);
  switch (i) {
    case 0: {
      const h = Math.max(peak(2, 3, 1.55, 1.7), peak(5.7, 2.6, 1.81, 2.15));
      return k >= 5
        ? ['000112289', 0]
        : h > 0.32
          ? ['344556667', h]
          : j >= 7
            ? ['001112346', 0.16]
            : ['112233489', h * 0.55];
    }
    case 1: {
      const h = peak(4.8, 3.8, 2.4, 1.7);
      return h > 0.31 ? ['34556677', h] : k >= 5 || j > 8 ? ['012223389', 0] : ['001133789', 0.14];
    }
    case 2:
      return j < 2
        ? ['000011147', 0.21]
        : j <= 5 && k >= 2 && k <= 4
          ? ['4555661', 0.85]
          : k < 2
            ? ['22339988', 0]
            : ['222339978', 0];
    case 3:
      return k >= 3 && j >= 3 && j < 8 ? ['00002244778', 0] : j > 7 ? ['113335599', 0] : ['111225669', 0];
    case 5:
      return k >= 6 && j >= 4 && j <= 8
        ? ['56667777', peak(6, 7, 1.6, 1.3)]
        : k <= 1 && j >= 3
          ? ['222299001', 0]
          : k >= 5
            ? ['11444850', 0]
            : j < 3
              ? ['003952', 0]
              : ['0011234589', 0];
    case 6:
      return peak(4.5, 3.5, 1.5, 1.25) > 0.43 ? ['555777', 0.68] : k >= 5 ? ['334880', 0] : ['000111223469', 0];
    case 7:
      return peak(3.7, 3.3, 1.7, 1.3) > 0.36
        ? ['44556677', peak(3.7, 3.3, 1.7, 1.3)]
        : j < 3
          ? ['3334419', 0]
          : ['0001122899', 0];
    default:
      return ['0123456789', 0];
  }
}
