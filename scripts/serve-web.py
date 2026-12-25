"""Static server for the exported web build with SPA fallback (deep links like /add/<peer> → index.html).
Usage: python3 scripts/serve-web.py <dir> <port>   — used to run a 2nd copy of the app (separate origin = separate account)."""
import http.server, os, sys
ROOT, PORT = sys.argv[1], int(sys.argv[2])
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def send_head(self):
        path = self.translate_path(self.path.split('?', 1)[0])
        if not os.path.exists(path): self.path = '/index.html'
        return super().send_head()
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache'); super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('0.0.0.0', PORT), H).serve_forever()
