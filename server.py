"""Loopback replay server with opt-in local clip saving."""

import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import NamedTemporaryFile

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1:3038"
MAX_BYTES = 32 * 1024 * 1024


class Replay(SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.headers.get("Host") != HOST or self.headers.get("Origin") != "http://" + HOST:
            return self.send_error(403)
        target = re.fullmatch(r"/clips/([0-9]{1,6})", self.path)
        if not target:
            return self.send_error(404)
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return self.send_error(400)
        if not 16 <= size <= MAX_BYTES:
            return self.send_error(413)
        self.connection.settimeout(20)
        video = self.rfile.read(size)
        if len(video) != size:
            return self.send_error(400)
        if self.headers.get("Content-Type") == "video/mp4" and video[4:8] == b"ftyp":
            suffix = ".mp4"
        elif self.headers.get("Content-Type") == "video/webm" and video.startswith(bytes.fromhex("1a45dfa3")):
            suffix = ".webm"
        else:
            return self.send_error(415)
        folder = ROOT / "exports"
        try:
            folder.mkdir(exist_ok=True)
            prefix = f"touchline-{target[1]}-"
            with NamedTemporaryFile(dir=folder, prefix=prefix, suffix=suffix, delete=False) as file:
                file.write(video)
        except OSError:
            return self.send_error(500)
        body = ("exports/" + Path(file.name).name).encode()
        self.send_response(201)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    handler = partial(Replay, directory=str(ROOT / "web"))
    with ThreadingHTTPServer(("127.0.0.1", 3038), handler) as server:
        print("Touchline at http://" + HOST)
        server.serve_forever()
