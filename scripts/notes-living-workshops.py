"""Build bilingual journal evidence from the frozen identities and Wikidata statements."""
from pathlib import Path
import runpy,json
ctx=runpy.run_path(str(Path(__file__).with_name("source-living-workshops.py")))
rows,details,values=ctx["rows"],ctx["details"],ctx["vals"]
fields=[("P19","出生地","Born in"),("P937","工作地点","Worked in"),("P800","代表作品","Notable work")]
ids={r["id"]:{k:[x["id"] for x in values(details.get(r["qid"],{}),k) if isinstance(x,dict) and "id" in x][:2] for k,*_ in fields} for r in rows}
keys=sorted({id for row in ids.values() for v in row.values() for id in v})
labels={}
for i in range(0,len(keys),50):
    labels.update(ctx["request"]("https://www.wikidata.org/w/api.php",action="wbgetentities",ids="|".join(keys[i:i+50]),props="labels",languages="en|zh|zh-hans")["entities"])
def label(i,langs):
    row=labels[i].get("labels",{})
    return next((row[k]["value"] for k in langs if k in row),"")
notes={}
for row in rows:
    lines=[]
    for k,zh,en in fields:
        for ident in ids[row["id"]][k]:
            a=label(ident,["zh-hans","zh","en"]);b=label(ident,["en","zh-hans","zh"])
            if a and b:lines.append([zh+" · "+a,en+" · "+b,"https://www.wikidata.org/wiki/"+row["qid"]])
    notes[row["id"]]=lines
(ctx["out"]/"notes.json").write_text(json.dumps(notes,ensure_ascii=False,indent=1),"utf-8")
