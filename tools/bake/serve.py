import http.server,os
class H(http.server.SimpleHTTPRequestHandler):
    def do_PUT(s):
        n=os.path.basename(s.path);assert n.endswith(('.glb','.png','.jpg','.json'))
        open(os.path.join('out',n),'wb').write(s.rfile.read(int(s.headers['content-length'])));s.send_response(200);s.end_headers()
    def end_headers(s): s.send_header('cache-control','no-store');super().end_headers()
    def log_message(s,*a): pass
os.makedirs('out',exist_ok=True);http.server.ThreadingHTTPServer(('127.0.0.1',5391),H).serve_forever()
