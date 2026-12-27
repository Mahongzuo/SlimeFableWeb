"""Local-only preview for a Vite outDir built with --no-copyPublicDir."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import sys
root=Path(__file__).resolve().parents[1]
build=root/'.cache'/sys.argv[1]
class Preview(SimpleHTTPRequestHandler):
    def translate_path(self,path):
        file=Path(super().translate_path(path))
        if file==build/'april.html':
            return str(root/'qa/evidence/april-overhaul/index.html')
        if file.is_dir() and (file/'index.html').is_file():
            return str(file/'index.html')
        if not file.is_file() and file.is_relative_to(build):
            return str(root/'public'/file.relative_to(build))
        return str(file)
    def log_message(self,*args): pass
def handler(*args,**kw):return Preview(*args,directory=str(build),**kw)
class Server(ThreadingHTTPServer):
    request_queue_size=256
Server(('127.0.0.1',int(sys.argv[2])),handler).serve_forever()
