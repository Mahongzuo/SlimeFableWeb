"""Capture the water effects from the same harbor camera on two production builds."""
import argparse
import importlib.util
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('element_combat', ROOT / 'scripts/qa-element-combat.py')
combat = importlib.util.module_from_spec(spec)
spec.loader.exec_module(combat)

CASES = [
    ('sweep', '普攻 · 水蛇', 'swing', 1, .082, combat.VIEW_NEAR),
    ('bubble', 'E · 水牢泡', 'skill', 'E', .39, combat.VIEW_NEAR),
    ('surge', 'R · 回澜', 'skill', 'R', .32, ([5.5, 4.2, -4.6], [0, .6, 4.3])),
    ('time', 'Q · 凝时', 'skill', 'Q', .72, ([3.7, 2.5, -3.1], [0, 1.8, 3.9])),
]


def capture(build, work, rows):
    errors = []
    with combat.home.sync_playwright() as pw, combat.home.serve(build.resolve()) as base:
        browser = pw.chromium.launch(channel='chrome', headless=True, args=[
            '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--mute-audio',
        ])
        page = combat.home.new_home(browser, base, errors=errors)
        later = page.locator('dialog.companion-book[open] button', has_text='暂时')
        if later.count():
            later.first.click()
        page.wait_for_function('!__slime.inputLock')
        page.evaluate(combat.SETUP, [combat.STAND, combat.FACING, combat.DUMMIES])
        page.add_style_tag(content='[id*=perf], [class*=perf-hud]{display:none!important}')
        for row, minute in rows:
            page.evaluate("m=>__homeCalib.setView([0,9,0],[1,9,0],m,'clear')", minute)
            for key, _label, kind, arg, age, view in CASES:
                page.evaluate(combat.PLACE, view)
                page.wait_for_function('__slime.grounded')
                page.evaluate("seed=>{Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);}", 54819)
                assert page.evaluate(combat.CAST, [0, kind, arg]), (row, key)
                combat.hold_at(page, age)
                combat.grab(page, work / f'{row}-{key}.jpg')
                print(row, key, flush=True)
        bad = page.evaluate("(__app.renderer.info.programs??[]).filter(p=>p.diagnostics?.runnable===false).map(p=>p.name)")
        browser.close()
    assert not bad, bad
    assert not errors, errors


def comparison(work):
    width, height = 420, 265
    sheet = Image.new('RGB', (4 * width, 3 * height), '#171a21')
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype('msyh.ttc', 17)
    for y, (row, title) in enumerate([('before', '修改前'), ('after', '修改后'), ('dusk', '夜间')]):
        for x, (key, label, *_rest) in enumerate(CASES):
            with Image.open(work / f'{row}-{key}.jpg') as src:
                tile = src.crop((38, 24, 922, 555)).resize((width - 5, height - 28), Image.Resampling.LANCZOS)
                sheet.paste(tile, (x * width, y * height))
            draw.text((x * width + 9, y * height + height - 25), f'{title}  {label}', fill='#ece7dc', font=font)
    sheet.save(ROOT / 'qa/evidence/water-skill-lighting.jpg', quality=93)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('build', type=Path)
    parser.add_argument('work', type=Path)
    parser.add_argument('--before', action='store_true')
    args = parser.parse_args()
    args.work.mkdir(parents=True, exist_ok=True)
    rows = [('before', 810)] if args.before else [('after', 810), ('dusk', 1160)]
    capture(args.build, args.work, rows)
    if not args.before:
        comparison(args.work)


if __name__ == '__main__':
    main()
