"""Serve a consistent production build during simultaneous local Vite rebuilds."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
import json
import math
import mimetypes
import os
import statistics
import subprocess
import sys
import threading

root = Path('dist')
evidence = Path('qa/evidence/build-upgrade/round')
evidence.mkdir(exist_ok=True, parents=True)
index = (root / 'index.html').read_bytes()
files = {'/' + p.relative_to(root).as_posix(): p.read_bytes()
         for p in root.rglob('*') if p.is_file() and not p.is_symlink()}
assert files['/index.html'] == index == (root / 'index.html').read_bytes()
files['/'] = index
build, = [p.split('/')[-1] for p in files if p.startswith('/assets/home-') and p.endswith('.js')]
print('Frozen build', build, flush=True)
mimetypes.add_type('text/javascript', '.js')
mimetypes.add_type('text/css', '.css')

class Snapshot(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *args):
        pass

    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        if path not in files:
            self.send_error(404)
            return
        body = files[path]
        self.send_response(200)
        mime = mimetypes.guess_type(path if path != '/' else 'index.html')[0]
        self.send_header('Content-Type', mime or 'application/octet-stream')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-cache')
        self.end_headers()
        try:
            self.wfile.write(body)
        except ConnectionError:
            pass

with ThreadingHTTPServer(('127.0.0.1', 0), Snapshot) as server:
    server.request_queue_size = 128
    url = 'http://127.0.0.1:%d/' % server.server_port
    threading.Thread(target=server.serve_forever, daemon=True).start()
    def run(name, script, *params):
        with (evidence / (name + '.log')).open('w', encoding='utf8') as f:
            subprocess.run([sys.executable, '-X', 'utf8', '-u', 'scripts/'+script+'.py', *params],
                           stdout=f, stderr=subprocess.STDOUT, env={**os.environ, 'HOUSE_URL': url},
                           check=True, timeout=300)
    if '--en' in sys.argv:
        run('english', 'qa-build-upgrade-07', '--en')
    if '--window' in sys.argv:
        run('window', 'qa-build-upgrade-07', '--window')
        print('Architecture, resize, undo, walk and reload passed', flush=True)
    if '--bench' in sys.argv:
        results, release = [], []
        for i in range(1, 6):
            name = os.environ.get('SERIES','after') + str(i)
            run(name, 'qa-living-homes-bench', url, '../build-upgrade/round/' + name)
            data = json.loads((evidence / (name + '.json')).read_text())
            assert data['build'] == [build]
            row = [data['0'][0]['open']]
            for n in ('0','1','12'):
                assert all(x['count'] == int(n) for x in data[n])
                row.append(statistics.median(x['p95'] for x in data[n]))
                release.extend(x['commit'] for x in data[n])
            results.append(row)
            print(name, [round(x,1) for x in row], flush=True)
        print('Medians', [round(statistics.median(v),1) for v in zip(*results)],
              'release P95', round(sorted(release)[math.ceil(len(release)*.95)-1],1))
    server.shutdown()
