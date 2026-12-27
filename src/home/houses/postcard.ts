import { L, tx } from '../../i18n/locale';
import type { PerspectiveCamera } from 'three';
const tr = (zh: string, en: string) => tx(L(zh, en));
/** An isolated viewfinder. It never calls the island clock or the weather controller. */
export function postcard(
  source: HTMLCanvasElement,
  camera: PerspectiveCamera,
  light: (v: number) => void,
  close: () => void
) {
  const box = document.createElement('div'),
    sky = document.createElement('canvas'),
    ui = document.createElement('div');
  box.className = 'house-postcard';
  box.dataset.i18nSkip = '';
  const old = camera.fov;
  const savedFilter = source.style.filter;
  const focus = () => {
    source.style.filter = [
      'sepia(.12) brightness(1.04)',
      'none',
      'sepia(.31) brightness(.90)',
      'brightness(.66) saturate(1.16)',
    ][hour.selectedIndex];
  };
  const select = (zh: string, en: string) =>
    '<select>' +
    tr(zh, en)
      .split('|')
      .map((t) => '<option>' + t + '</option>')
      .join('') +
    '</select>';
  ui.innerHTML =
    select('晨光|正午|黄昏|暖夜', 'Morning|Noon|Sunset|Night') +
    select('晴|雨|雪|雾', 'Fair|Rain|Snow|Fog') +
    '<label>' +
    tr('焦距', 'Lens') +
    ' <input type="range" min="28" max="75" value="' +
    camera.getFocalLength() +
    '"></label>' +
    '<label><input type="checkbox" checked>' +
    tr('纸边', 'Frame') +
    '</label><button>PNG ↓</button><button>' +
    tr('回到草稿', 'Back to draft') +
    '</button><small></small>';
  box.append(sky, ui);
  document.body.append(box);
  const [hour, weather] = Array.from(ui.querySelectorAll('select')),
    [lens, frame] = Array.from(ui.querySelectorAll('input')),
    [save, back] = Array.from(ui.querySelectorAll('button'));
  hour.selectedIndex = 1;
  hour.onchange = focus;
  lens.oninput = () => {
    camera.setFocalLength(+lens.value);
  };
  const ctx = sky.getContext('2d')!;
  let raf = 0,
    snap = false;
  function draw(ms: number) {
    const w = source.width,
      h = source.height;
    if (sky.width !== w || sky.height !== h) {
      sky.width = w;
      sky.height = h;
    }
    const a = hour.selectedIndex,
      b = weather.selectedIndex;
    light([0.18, 0, 0.65, 1][a]);
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, ['#ffe29e65', '#00000000', '#e780536e', '#0d1a55bc'][a]);
    g.addColorStop(1, ['#ffd9b719', '#00000000', '#57233a45', '#12264675'][a]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    if (b) {
      ctx.fillStyle = ['', '#23466442', '#e1f7ff38', '#e5f0efd0'][b];
      ctx.fillRect(0, 0, w, h);
    }
    if (b === 1 || b === 2) {
      const rain = b === 1;
      ctx.fillStyle = ctx.strokeStyle = rain ? '#def3fc80' : '#ffffffd0';
      ctx.beginPath();
      for (let i = 0; i < 210; i++) {
        const y = (i * 67.35 + ms * (rain ? 0.8 : 0.06) * (1 + (i % 3) * 0.14)) % (h + 20),
          x = (i * 243.36 + (rain ? -y * 0.16 : 12 * Math.sin(i + ms * 0.001)) + w) % w;
        if (rain) {
          ctx.moveTo(x, y);
          ctx.lineTo(x - 2, y + 13);
        } else {
          ctx.moveTo(x + 2, y);
          ctx.arc(x, y, 1 + (i % 3) * 0.45, 0, Math.PI * 2);
        }
      }
      if (rain) ctx.stroke();
      else ctx.fill();
    }
    if (frame.checked) {
      ctx.lineWidth = Math.min(w, h) * 0.045;
      ctx.strokeStyle = '#fff4d9';
      ctx.strokeRect(0, 0, w, h);
    }
    if (snap) {
      snap = false;
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const c = out.getContext('2d')!;
      const fail = () =>
        (ui.querySelector('small')!.textContent = tr('未能导出，请重试', 'Export failed. Try again.'));
      try {
        c.filter = source.style.filter || 'none';
        c.drawImage(source, 0, 0);
        c.filter = 'none';
        c.drawImage(sky, 0, 0);
        out.toBlob((blob) => {
          if (!blob) return fail();
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'SlimeFable-' + Date.now() + '.png';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        });
      } catch {
        fail();
      }
    }
    raf = requestAnimationFrame(draw);
  }
  save.onclick = () => {
    snap = true;
  };
  back.onclick = close;
  raf = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(raf);
    box.remove();
    source.style.filter = savedFilter;
    camera.fov = old;
    camera.updateProjectionMatrix();
  };
}
