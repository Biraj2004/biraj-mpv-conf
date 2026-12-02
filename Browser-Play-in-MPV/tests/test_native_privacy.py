import importlib.util
import io
import json
from pathlib import Path
import struct
import sys
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location(
    "mpv_launcher", Path(__file__).resolve().parents[1] / "mpv_native_host" / "mpv_launcher.py"
)
launcher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(launcher)


class NativePrivacyTests(unittest.TestCase):
    def test_signed_url_reaches_mpv_without_appearing_in_diagnostics(self):
        url = "https://media.example/video.mkv?sig=test-sensitive-value&a=%20&b=+&ref=1"
        message = {"action": "open", "url": url, "time": 42, "title": "Private title"}
        with (
            patch.object(launcher, "_read_message", return_value=message),
            patch.object(launcher, "_write_message") as reply,
            patch.object(launcher, "_find_mpv", return_value="mpv"),
            patch.object(launcher, "_log") as log,
            patch.object(launcher.subprocess, "Popen") as spawn,
        ):
            launcher.main()

        self.assertEqual(spawn.call_args.args[0][-2:], ["--", url])
        self.assertIn("--force-window=immediate", spawn.call_args.args[0])
        self.assertIn("--start=42", spawn.call_args.args[0])
        self.assertIn("--force-media-title=Private title", spawn.call_args.args[0])
        reply.assert_called_once_with({"success": True})
        self.assertNotIn("test-sensitive-value", str(log.call_args_list))
        self.assertNotIn("Private title", str(log.call_args_list))

    def test_magnet_and_title_time_sanitization(self):
        magnet = "magnet:?xt=urn:btih:abcdef123456&dn=Example"
        message = {
            "action": "open",
            "url": magnet,
            "time": -10,
            "title": f'--He said "hi"\nline2\r{"x" * 350}',
        }
        with (
            patch.object(launcher, "_read_message", return_value=message),
            patch.object(launcher, "_write_message") as reply,
            patch.object(launcher, "_find_mpv", return_value="mpv"),
            patch.object(launcher, "_log"),
            patch.object(launcher.subprocess, "Popen") as spawn,
        ):
            launcher.main()

        args = spawn.call_args.args[0]
        self.assertEqual(args[-2:], ["--", magnet])
        self.assertFalse(any(a.startswith("--start=") for a in args))
        title_arg = next(a for a in args if a.startswith("--force-media-title="))
        title_val = title_arg.split("=", 1)[1]
        self.assertEqual(len(title_val), 300)
        self.assertFalse(title_val.startswith("-"))
        self.assertNotIn('"', title_val)
        self.assertNotIn("\n", title_val)
        reply.assert_called_once_with({"success": True})

    def test_validation_and_error_responses_omit_urls(self):
        cases = [
            ({"url": 123}, "invalid_url_type"),
            ({"url": "file:///C:/secret.mkv"}, "disallowed_protocol"),
            ({"url": "javascript:alert(1)"}, "disallowed_protocol"),
        ]
        for msg, expected_error in cases:
            with (
                patch.object(launcher, "_read_message", return_value=msg),
                patch.object(launcher, "_write_message") as reply,
                patch.object(launcher, "_log") as log,
            ):
                launcher.main()
            reply.assert_called_once_with({"success": False, "error": expected_error})
            self.assertNotIn("secret.mkv", str(log.call_args_list))

        with (
            patch.object(launcher, "_read_message", return_value={"url": "https://media.example/v?sig=secret"}),
            patch.object(launcher, "_write_message") as reply,
            patch.object(launcher, "_find_mpv", return_value=None),
            patch.object(launcher, "_log") as log,
        ):
            launcher.main()
        self.assertEqual(reply.call_args.args[0]["error"], "mpv_not_found")
        self.assertNotIn("secret", str(log.call_args_list))

        with (
            patch.object(launcher, "_read_message", return_value={"url": "https://media.example/v?sig=secret"}),
            patch.object(launcher, "_write_message") as reply,
            patch.object(launcher, "_find_mpv", return_value="mpv"),
            patch.object(launcher, "_log") as log,
            patch.object(launcher.subprocess, "Popen", side_effect=OSError(2, "No such file")),
        ):
            launcher.main()
        self.assertEqual(reply.call_args.args[0], {"success": False, "error": "launch_failed", "errno": 2})
        self.assertNotIn("secret", str(log.call_args_list))

    def test_length_prefixed_native_messaging_roundtrip(self):
        payload = {"action": "open", "url": "https://media.example/v.mkv?sig=abc%20def"}
        encoded = json.dumps(payload).encode("utf-8")
        fake_in = io.BytesIO(struct.pack("<I", len(encoded)) + encoded)
        fake_out = io.BytesIO()
        stdin_proxy = type("S", (), {"buffer": fake_in})()
        stdout_proxy = type("S", (), {"buffer": fake_out})()
        with patch.object(sys, "stdin", stdin_proxy), patch.object(sys, "stdout", stdout_proxy):
            self.assertEqual(launcher._read_message(), payload)
            launcher._write_message({"success": True})
        raw = fake_out.getvalue()
        msg_len = struct.unpack("<I", raw[:4])[0]
        self.assertEqual(json.loads(raw[4 : 4 + msg_len].decode("utf-8")), {"success": True})
