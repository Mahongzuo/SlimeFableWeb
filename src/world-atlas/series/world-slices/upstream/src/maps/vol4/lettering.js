export const signs = [
  'THE CROWN|BOOKS|BAKERY|TEA ROOM',
  'TAPAS|FLORES|CAFÈ|MERCAT',
  'دار الشاي|السوق|RIAD|بهارات',
  'FISK|BAKERI|KAFFE|BRYGGEN',
  'السوق|MARINA|قهوة|DUBAI',
  'ตลาด|เยาวราช|อาหาร|ชา',
  'WARUNG|KOPI|UBUD|BATIK',
  'PIER|WINES|COFFEE|ARROWTOWN',
].map((s) => s.split('|'));
export function paintMapAtlas({ add }) {
  for (let row of signs)
    row.forEach((s, i) =>
      add(s, 256, 64, (g, w, h) => {
        g.fillStyle = ['#82392c', '#1a4b51', '#193554', '#482a17'][i];
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#e6c076';
        g.strokeRect(3, 3, w - 6, h - 6);
        g.fillStyle = '#ffedb2';
        g.font = 'bold 41px serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(s, w / 2, h / 2, w - 17);
      }),
    );
}
