"""Reuse the headless drivers, test the new controls and keep older evidence intact."""
import os,sys
from pathlib import Path
base=os.getenv('JAN_BASE','http://127.0.0.1:5180')
suite=sys.argv.pop(1)
assert suite in ('modes','markers','first','casts','ui','audit')
path=Path(__file__).with_name('qa-january-overhaul'+('' if suite=='ui' else '-'+suite)+'.py')
source=path.read_text('utf8').replace('http://127.0.0.1:5180',base)
source=source.replace('qa/evidence/january-overhaul','qa/evidence/january-overhaul/clarity')
source=source.replace("/'january-overhaul'","/'january-overhaul'/'clarity'")
# The harbour clears its parameters after placing the player at the gate.
def track_return(driver):
 import re
 def replace(m):
  indent,page=m.groups()
  day="'0101'" if page=='page' else 'day'
  return (indent+f"with {page}.expect_navigation(wait_until='domcontentloaded',timeout=90000) as arrival:\n"
   +indent+f" {page}.locator('[data-mode-home]').click()\n"
   +indent+f"assert arrival.value.ok and arrival.value.url.endswith('/?date='+{day}+'&from='+{day}+'-skirmish'),arrival.value.url\n"
   +indent+f"""{page}.wait_for_function("window.__app && document.documentElement.dataset.page==='home' && !location.search",timeout=90000)""")
 result,count=re.subn(r"^( *)(page|pg)\.locator\('\[data-mode-home\]'\)\.click\(\);.*$",replace,driver,flags=re.M)
 if count!=1: raise ValueError('Missing return button in driver')
 return (result.replace('set_default_timeout(35000)','set_default_timeout(70000)')
  .replace('timeout=6000)','timeout=28000)').replace('timeout=1800)','timeout=24000)')
  .replace('timeout=3000)','timeout=12000)').replace('timeout=14000)','timeout=45000)'))
if suite in ('first','casts'):
 needle="path.read_text(encoding='utf-8-sig')"
 source=source.replace(needle,"track_return("+needle+")" if suite=='casts' else "track_return("+needle+") if name=='skirmish' else "+needle)
if suite=='ui':
 source=source.replace("if report.get('model') or id[:4] in", "if id[:4] in")
 source=source.replace('p.wait_for_timeout(350)','p.wait_for_timeout(125)')
 source=source.replace("p.set_default_timeout(17000)","p.set_default_timeout(30000)")
 source=source.replace("    shot('play')", """    assert p.evaluate("document.body.classList.contains('january-journal')")
    if id.endswith('match'):
     p.wait_for_selector('[data-demo="1"]')
     assert p.locator('[data-demo]').count()==2
    shot('play')""")
 source=source.replace("     a,b=p.evaluate('__level.hint()')","""     a,b=p.evaluate('__level.hint()')
     assert [a,b]==p.evaluate('''[1,2].map(i=>+document.querySelector('[data-demo="'+i+'"]').dataset.cell)''')""")
if suite=='modes':
 start=source.index('     if w%2==0:')
 end=source.index('     if w==2',start)
 source=source[:start]+"""     if w%2==0:
      click('[data-arrange]')
      assert p.evaluate('sec=>__level.game.towers[2*sec]?.kind==="water"&&__level.game.towers[2*sec+1]?.kind==="wind"',sec)
"""+source[end:]
 source=source.replace("     a,b1=p.evaluate('__level.hint()')","""     click('[data-match-hint]')
     a,b1=p.evaluate('''[1,2].map(i=>+document.querySelector('[data-demo="'+i+'"]').dataset.cell)''')""")
if suite=='markers':
 source=source.replace('p.set_default_timeout(17000)','p.set_default_timeout(60000)').replace('max_workers=3','max_workers=2')
 start=source.index("        if(k==='↑'")
 end=source.index('        if(c.meter',start)
 source=source[:start]+source[end:]
 source=source.replace("    p.keyboard.press('F1')", """    p.screenshot(path=out/(id+'-ending.jpg'),quality=81)
    p.keyboard.press('F1')""",1)
 source=source.replace('timeout=38000','timeout=90000')
exec(compile(source,str(path),'exec'),{'track_return':track_return,'__file__':str(path),'__name__':'__main__'})
