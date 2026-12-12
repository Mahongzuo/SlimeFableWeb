"""Check recorded evidence without opening a browser or writing the game save."""
from pathlib import Path
import ast
import json
import re

evidence = Path('qa/evidence/china-shadows')
cities = 'beijing shanghai guangzhou nanjing jinan hangzhou chongqing shenzhen'.split()

def records(name):
    return (evidence / (name + '.log')).read_text(encoding='utf-8-sig').splitlines()

def shots(city):
    for suffix in ('gate', '0', '1', '2', '3', '4', '5'):
        for phase in ('before' if suffix == 'gate' else 'old', 'after'):
            path = evidence / f'{phase}-{city}-{suffix}.jpg'
            assert path.read_bytes().startswith(b'\xff\xd8'), str(path)

walk = records('walk')
for name in ('cq', 'hz'):
    finish = next(line for line in records(name) if line.startswith('end '))
    assert ast.literal_eval(finish[4:])['progress']['completions'] == 1

probes = [ast.literal_eval(line[6:]) for line in records('after') if line.startswith('probe ')]
assert len(probes) == 8
papers = {}
for name in ('sides2', 'retest'):
    for line in records(name):
        if line.split(' ')[0] in cities:
            current = line.split(' ')[0]
        if line.startswith('paper '):
            papers[current] = ast.literal_eval(line[6:])

for idx, city in enumerate(cities):
    shots(city)
    if idx not in (5, 6):
        assert any(line.startswith('PASS ' + city + ' ') for line in walk), city
    paper = papers[city]
    assert paper['side'] == [3, 3] and paper['found'] == 31 and paper['fun'] == 15, (city, paper)
    row = json.loads((evidence / f'after-{city}.json').read_text())
    assert len(row['sites']) == len(probes[idx]) == 3
    for (_, y, _), sample in zip(row['sites'], probes[idx]):
        expected = [y, y+4.04, y+4.04/16, y+4.04/2, y+4.04]
        actual = [sample['floor'], sample['roof'], *sample['stair']]
        assert all(abs(a-b) < .02 for a, b in zip(actual, expected)), (city, actual)
    print(city, 'main, both side flags, five secrets, four street flags, support and screenshots OK')

for name in ('ui2', 'en'):
    assert records(name).count('ui-ok') == 8
verify = records('verify-stable')
assert 'resume, retry and one reward OK' in verify
assert 'final [3, 1]' in verify
assert sum(s.startswith('both scenes visible ') for s in verify) == 3
assert not any(re.match('^(FAIL|PAGE)', s) for s in verify)
print('56 pairs, 120 support samples, bilingual help, branch choices, resume, payout and finale OK')
