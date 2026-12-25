"""Check local clip storage without network access."""

import io
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch

import server


class ClipStorage(unittest.TestCase):
    def setUp(self):
        self.folder = TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.root = Path(self.folder.name)
        root = patch.object(server, "ROOT", self.root)
        root.start()
        self.addCleanup(root.stop)
        self.request = Mock()
        self.request.path = "/clips/120727"
        self.header = bytes.fromhex("000000186674797069736f6d0000020069736f6d69736f32")
        self.request.headers = {"Host": server.HOST, "Origin": "http://" + server.HOST,
                                "Content-Type": "video/mp4", "Content-Length": str(len(self.header))}

    def submit(self, body):
        self.request.wfile = io.BytesIO()
        self.request.rfile = io.BytesIO(body)
        server.Replay.do_POST(self.request)
        return self.request.wfile.getvalue().decode()

    def test_isolated_unique_paths_preserve_container_header(self):
        first = self.root / self.submit(self.header)
        second = self.root / self.submit(self.header)
        self.assertNotEqual(first, second)
        self.assertEqual(first.parent, self.root / "exports")
        self.assertEqual(first.suffix, ".mp4")
        self.assertEqual(first.read_bytes(), self.header)
        self.request.send_response.assert_called_with(201)

    def test_missing_origin_rejected_without_writing(self):
        del self.request.headers["Origin"]
        self.submit(self.header)
        self.request.send_error.assert_called_once_with(403)
        self.assertFalse((self.root / "exports").exists())

    def test_size_and_type_limits(self):
        self.submit(self.header[:-1])
        self.request.send_error.assert_called_with(400)
        self.request.headers["Content-Type"] = "video/webm"
        self.submit(self.header)
        self.request.send_error.assert_called_with(415)
        self.request.headers["Content-Length"] = str(server.MAX_BYTES+1)
        self.submit(self.header)
        self.request.send_error.assert_called_with(413)
        self.assertFalse((self.root / "exports").exists())
