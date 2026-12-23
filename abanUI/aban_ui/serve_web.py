import os
import sys
import gzip
import http.client
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = 5050
DIRECTORY = os.path.join(os.path.dirname(os.path.abspath(__file__)), "build", "web")

# In-memory gzip cache for static assets
_GZIP_CACHE = {}

class SPAHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, PATCH, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _proxy_to_api(self, method):
        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length) if content_length > 0 else None

        # Clean headers for upstream
        upstream_headers = {}
        for k, v in self.headers.items():
            k_lower = k.lower()
            if k_lower not in ("host", "connection", "transfer-encoding"):
                upstream_headers[k] = v
        upstream_headers["Host"] = "127.0.0.1:8000"
        upstream_headers["Connection"] = "close"
        client_ip = self.client_address[0] if getattr(self, "client_address", None) else "127.0.0.1"
        existing_xff = upstream_headers.get("X-Forwarded-For")
        upstream_headers["X-Forwarded-For"] = f"{existing_xff}, {client_ip}" if existing_xff else client_ip
        upstream_headers["X-Real-IP"] = client_ip

        conn = None
        try:
            conn = http.client.HTTPConnection("127.0.0.1", 8000, timeout=120)
            conn.request(method, self.path, body=body, headers=upstream_headers)
            resp = conn.getresponse()

            content_type = resp.getheader("Content-Type", "")
            is_sse = "text/event-stream" in content_type or "stream" in self.path

            self.send_response(resp.status)
            for hk, hv in resp.getheaders():
                hk_lower = hk.lower()
                if hk_lower not in ("transfer-encoding", "content-length", "connection"):
                    self.send_header(hk, hv)
            self.send_header("Access-Control-Allow-Origin", "*")

            if is_sse:
                self.send_header("Transfer-Encoding", "chunked")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("X-Accel-Buffering", "no")
                super().end_headers()

                # Stream chunk-by-chunk with immediate flush
                while True:
                    chunk = resp.read(256)
                    if not chunk:
                        break
                    try:
                        self.wfile.write(f"{len(chunk):X}\r\n".encode("ascii") + chunk + b"\r\n")
                        self.wfile.flush()
                    except (BrokenPipeError, ConnectionResetError):
                        break
                try:
                    self.wfile.write(b"0\r\n\r\n")
                    self.wfile.flush()
                except Exception:
                    pass
            else:
                resp_length = resp.getheader("Content-Length")
                if resp_length is not None:
                    self.send_header("Content-Length", resp_length)
                super().end_headers()

                while True:
                    chunk = resp.read(65536)
                    if not chunk:
                        break
                    try:
                        self.wfile.write(chunk)
                    except (BrokenPipeError, ConnectionResetError):
                        break
                try:
                    self.wfile.flush()
                except Exception:
                    pass

        except Exception as e:
            try:
                self.send_response(502)
                self.send_header("Content-Type", "application/json")
                self.send_header("Access-Control-Allow-Origin", "*")
                super().end_headers()
                self.wfile.write(f'{{"error": "Bad Gateway", "detail": "{e}"}}'.encode("utf-8"))
            except Exception:
                pass
        finally:
            if conn:
                try:
                    conn.close()
                except Exception:
                    pass

    def do_POST(self):
        if self.path.startswith("/api/"):
            return self._proxy_to_api("POST")
        self.send_response(404)
        self.end_headers()

    def do_PUT(self):
        if self.path.startswith("/api/"):
            return self._proxy_to_api("PUT")
        self.send_response(404)
        self.end_headers()

    def do_PATCH(self):
        if self.path.startswith("/api/"):
            return self._proxy_to_api("PATCH")
        self.send_response(404)
        self.end_headers()

    def do_DELETE(self):
        if self.path.startswith("/api/"):
            return self._proxy_to_api("DELETE")
        self.send_response(404)
        self.end_headers()

    def do_GET(self):
        if self.path.startswith("/api/"):
            return self._proxy_to_api("GET")

        clean_path = self.path.split('?')[0].rstrip('/')
        if clean_path in ("/general-manager", "/general_manager", "/admin", "/superadmin", "/manager"):
            self.path = "/general_manager.html"

        path = self.translate_path(self.path)
        if not os.path.exists(path) or os.path.isdir(path):
            self.path = "/index.html"
            path = self.translate_path(self.path)

        if not os.path.isfile(path):
            self.send_response(404)
            self.end_headers()
            return

        mtime = os.path.getmtime(path)
        size = os.path.getsize(path)
        etag = f'"{int(mtime)}-{size}"'

        # ETag 304 Not Modified validation
        if self.headers.get("If-None-Match") == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Access-Control-Allow-Origin", "*")
            self._apply_cache_headers(path)
            super().end_headers()
            return

        accept_encoding = self.headers.get("Accept-Encoding", "")
        compressible_exts = ('.js', '.wasm', '.json', '.css', '.html', '.svg')
        use_gzip = "gzip" in accept_encoding and path.endswith(compressible_exts)

        gz_path = path + ".gz"
        if "gzip" in accept_encoding and os.path.isfile(gz_path) and os.path.getmtime(gz_path) >= os.path.getmtime(path):
            gz_size = os.path.getsize(gz_path)
            self.send_response(200)
            ctype = self.guess_type(path)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Content-Length", str(gz_size))
            self.send_header("ETag", etag)
            self._apply_cache_headers(path)
            self.send_header("Access-Control-Allow-Origin", "*")
            super().end_headers()

            with open(gz_path, "rb") as f:
                while True:
                    buf = f.read(65536)
                    if not buf:
                        break
                    self.wfile.write(buf)
            return

        if use_gzip:
            cached = _GZIP_CACHE.get(path)
            if cached and cached["mtime"] == mtime:
                compressed_data = cached["data"]
            else:
                try:
                    with open(path, "rb") as f:
                        raw_data = f.read()
                    compressed_data = gzip.compress(raw_data, compresslevel=6)
                    _GZIP_CACHE[path] = {"mtime": mtime, "data": compressed_data}
                except Exception:
                    compressed_data = None

            if compressed_data is not None:
                self.send_response(200)
                ctype = self.guess_type(path)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Encoding", "gzip")
                self.send_header("Content-Length", str(len(compressed_data)))
                self.send_header("ETag", etag)
                self._apply_cache_headers(path)
                self.send_header("Access-Control-Allow-Origin", "*")
                super().end_headers()
                self.wfile.write(compressed_data)
                return

        return super().do_GET()

    def _apply_cache_headers(self, path):
        clean_path = path.replace("\\", "/").rstrip("/")
        basename = os.path.basename(clean_path).lower()
        if basename in ("", "index.html", "general_manager.html", "general-manager.html", "admin.html", "manager.html", "version.json", "main.dart.js", "flutter.js", "flutter_bootstrap.js", "flutter_service_worker.js") or clean_path.endswith("/web") or "logo" in basename or "favicon" in basename or "icon" in basename or basename.endswith((".html", ".png", ".ico", ".svg", ".json", ".js", ".css")):
            self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
            self.send_header("Pragma", "no-cache")
            self.send_header("Expires", "0")
        else:
            # Static assets like fonts, wasm
            self.send_header("Cache-Control", "public, max-age=86400")

    def end_headers(self):
        path = self.translate_path(self.path)
        self.send_header("Access-Control-Allow-Origin", "*")
        self._apply_cache_headers(path)
        super().end_headers()

    def do_HEAD(self):
        clean_path = self.path.split('?')[0].rstrip('/')
        if clean_path in ("/general-manager", "/general_manager", "/admin", "/superadmin", "/manager"):
            self.path = "/general_manager.html"

        path = self.translate_path(self.path)
        if not os.path.exists(path) or os.path.isdir(path):
            self.path = "/index.html"
        return super().do_HEAD()

    def log_message(self, format, *args):
        try:
            sys.stderr.write("%s - - [%s] %s\n" % (self.address_string(), self.log_date_time_string(), format % args))
            sys.stderr.flush()
        except Exception:
            pass

class ResilientServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True

if __name__ == "__main__":
    server_address = ("127.0.0.1", PORT)
    with ResilientServer(server_address, SPAHandler) as httpd:
        httpd.serve_forever()
