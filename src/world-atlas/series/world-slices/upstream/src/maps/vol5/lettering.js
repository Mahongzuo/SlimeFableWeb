import { streets } from './plan.js';
export const shops = [
  'DELI • 24H|HUDSON BOOKS|PIZZA|SOHO COFFEE|CANAL MARKET|JAZZ CLUB',
  'LAKE DINER|LOOP RECORDS|CHICAGO DOGS|RIVER CAFE|UNION BANK|WEST GOODS',
  'OCEAN|PALMS HOTEL|CAFÉ CUBA|SURF CLUB|FLAMINGO|GELATO',
  'PRESERVATION|JAZZ|PRALINES|BAYOU BAR|BEIGNETS|FRENCH MARKET',
  'NEON MOTEL|JACKPOT|STAR DINER|DESERT INN|LUCKY 7|SHOWTIME',
  'SUNSET|DONUTS|PACIFIC SURF|AUTO REPAIR|MELROSE|BURGER',
  'CABLE CAR|BAY BAKERY|GOLDEN TEA|PIER SEAFOOD|CITY LIGHTS|LAUNDRY',
  'PIKE COFFEE|FISH MARKET|RAIN RECORDS|CASCADE|FERRY CAFE|NORTH BOOKS',
].map((s) => s.split('|'));
export const signs = [
  'HOLLYWOOD',
  'PUBLIC MARKET CENTER',
  'WELCOME TO LAS VEGAS',
  'BELLAGIO',
  'CAESARS PALACE',
  'THE VENETIAN',
  'PARIS',
  'WYNN',
  'FREMONT',
  'MOTEL',
  'AMERICAN LOOP',
  'SUBWAY',
  'UNDERGROUND',
  'PIER 39',
  'TIMES SQUARE',
  'BROADWAY',
  'BEVERLY HILLS',
  'SANTA MONICA',
  'GRAND CENTRAL',
  'OCEAN DRIVE',
  'JACKSON SQUARE',
  'HOTEL',
  'PARK',
  'EXIT',
  'NORTH',
  'WEST',
  'SOUTH',
  'EAST',
  'METRO',
  'RECORDS',
  'PHARMACY',
  'BARBER',
  'GAS',
  'WASH',
  'CHICAGO',
  'DOLBY',
  'HOLLYWOOD STUDIOS',
  'ROUTE 66',
  'FERRY',
  'STOP',
  'SPHERE',
  'SANDS',
  'MIRAGE',
  'ARIA',
  'SUNSET PLAZA',
  'PALAZZO',
  'OASIS',
  'EXPO',
  'VALET',
  'PARKING',
  'DEL MAR',
  'RIVIERA',
  'MADISON SQUARE GARDEN',
];
export function paintMapAtlas({ add }) {
  [...new Set([...shops.flat(), ...signs, ...streets])].forEach((s, i) =>
    add(s, 256, 64, (g, w, h) => {
      const bg = ['#a22e26', '#152e37', '#133e41', '#46223d', '#075461', '#b83450'][i % 6],
        ink = ['#ffdf9a', '#f5eedb', '#ffcc8c', '#ff97c7', '#9df8ff'][i % 5];
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = ink;
      g.lineWidth = 1.6;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = ink;
      g.font = ['bold 37px Georgia', '900 42px Arial', 'italic bold 39px Georgia', 'bold 36px monospace'][i % 4];
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(s, 128, 34, 231);
    }),
  );
}
