"""Serve a private local QA build, with enough pending connections for headless workers."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
import sys

class Server(ThreadingHTTPServer):
    request_queue_size=256

root=Path(__file__).resolve().parents[1]/'.cache'/sys.argv[1]
assert root.parent.name=='.cache'
Server(('127.0.0.1',int(sys.argv[2])),partial(SimpleHTTPRequestHandler,directory=root)).serve_forever()
