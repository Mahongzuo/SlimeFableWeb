"""Compare actual shipped source assets to the local review ledger without changing its status."""
import csv,hashlib,json
from pathlib import Path
from collections import Counter
repo=Path(__file__).resolve().parents[1]
root=repo/'qa/evidence/island-life'
root.mkdir(parents=True,exist_ok=True)
with (repo/'release/steam/audit/rights.csv').open(encoding='utf-8-sig',newline='') as src:
    ledger={r['文件']:r for r in csv.DictReader(src)}
counts=Counter()
with (root/'assets.csv').open('w',encoding='utf-8-sig',newline='') as out:
    write=csv.writer(out)
    write.writerow(['文件','当前 SHA256','与旧台账对照','原台账状态','原来源线索','原凭据线索'])
    for file in sorted((repo/'public').rglob('*')):
        if not file.is_file():continue
        key=file.relative_to(repo).as_posix()
        sha=hashlib.sha256(file.read_bytes()).hexdigest()
        row=ledger.get(key,{})
        state='未登记' if not row else '一致' if row['SHA256'].lower()==sha else '内容变化'
        counts[state]+=1
        write.writerow([key,sha,state,row.get('结论'),row.get('作者或来源'),row.get('凭据或线索')])
print(json.dumps({'inventory':counts,'review':Counter(r['结论'] for r in ledger.values())},ensure_ascii=False))
