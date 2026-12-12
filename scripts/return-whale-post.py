"""Restore the receipts earned in the first complete real-controller run and exercise chart re-entry."""
from pathlib import Path
import json
out=Path(__file__).resolve().parents[1]/'qa/evidence/whale-post'
earned=json.loads((out/'first-finale.json').read_text('utf8'))['awards']
for relic in ['kite','ray','bell']:assert earned['whale/paid/'+relic]==1
source=Path(__file__).with_name('play-whale-post.py').read_text('utf8')
begin=source.split(' move(sites[0]);button()')[0].replace("mechanics.json","return.json")
end=source[source.index(" logit('immediate'"):]
exec(begin+"""
 E("records=>{Object.assign(w.h.life.records,records)}",{k:v for k,v in earned.items() if not ('post' in k or k in ('whale/reply','whale/rise'))})
 logit('restored',E('w.open'))
"""+end)

