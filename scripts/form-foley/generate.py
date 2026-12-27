"""Generate source takes on the local Stable Audio 3 Small SFX instance."""
import json, runpy, sys, time, urllib.request, urllib.parse
from pathlib import Path
workflow=runpy.run_path(str(Path(__file__).parents[1]/'combat-sfx/generate.py'))['workflow']
prompts={
 'heel':'Individual hard leather ankle boot heels clicking on a stone pavement, crisp single footsteps spaced apart, dry studio foley',
 'flat':'Light quick footsteps in soft ballet flats on wooden floor, gentle soft taps, close dry foley',
 'boot':'Firm individual footsteps, heavy thick leather boots striking a paved courtyard, solid dull thumps with little grit',
 'snow':'Close footsteps crunching and squeaking in fresh deep powder snow, individual crunchy footsteps',
 'lift':'Dry short foot scuff of a leather shoe pushing off the ground to jump, quick fabric swish',
 'land':'One jump landing with both feet on a hard wood floor, soft double impact, low resonant thud',
 'baton':'Quick short swish of a thin wooden conductors baton slicing air, sharp tiny whip',
 'pluck':'A warm single short plucked violin string pizzicato, playful soft woody attack',
 'glass':'Single crystal glass marimba key struck gently with a soft mallet, clear ringing note',
 'petal':'Fast swirl of dry flower petals in a soft gust of wind, light rustling airy swirl',
 'harp':'An ascending glissando played on concert harp, sweeping a magical arpeggio',
 'flute':'A soft wooden flute trilling a short bright rising birdlike phrase',
 'orch':'Grand orchestral staccato hit, low timpani, rich brass and string ensemble resolving into a resonant major chord',
}
def req(path,body=None):
    with urllib.request.urlopen('http://127.0.0.1:8196/'+path,json.dumps(body).encode() if body else None,timeout=80) as r:return r.read()
raw=Path(sys.argv[1]);raw.mkdir(parents=True,exist_ok=True)
for take in range(3):
    for i,(name,text) in enumerate(prompts.items()):
        id=name+str(take)
        file=raw/(id+'.flac')
        if file.exists():continue
        graph=workflow(text,137093+take*100+i,id)
        key=json.loads(req('prompt',{'prompt':graph}))['prompt_id']
        for _ in range(900):
            time.sleep(.25)
            job=json.loads(req('history/'+key)).get(key)
            if job: break
        if not job or not job['status']['completed']:raise RuntimeError(str(job)[-800:])
        file.write_bytes(req('view?'+urllib.parse.urlencode(job['outputs']['8']['audio'][0])))
        print(id,flush=True)
