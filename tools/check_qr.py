#!/usr/bin/env python3
"""Decode an actual PNG with ZXing-C++ and require one exact, independently specified QR."""

import argparse
import hashlib
import importlib.metadata
import io
import json
from pathlib import Path
import re
import sys
import warnings

from PIL import Image
import zxingcpp

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_FIXTURE = ROOT / "fixtures/qr/external-person04.json"
MAX_BYTES = 2 * 1024 * 1024


def load_fixture(path):
    """No application import: the expected identity is a manually maintained test vector."""
    value = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(value, dict) or set(value) != {"namespace", "participantId", "payload"}:
        raise ValueError("The QR fixture must define namespace, participantId and payload.")
    for field in ("namespace", "participantId"):
        if not isinstance(value[field], str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,39}", value[field], flags=re.ASCII):
            raise ValueError("The QR fixture contains an invalid identifier.")
    expected = f"PORTARIA:1:{value['namespace']}:{value['participantId']}"
    if value["payload"] != expected or len(expected.encode("ascii")) > 200:
        raise ValueError("The QR fixture payload does not match its independently stated identifiers.")
    return value


def verify_png(path, fixture):
    path = Path(path)
    if path.stat().st_size > MAX_BYTES:
        raise ValueError("The PNG exceeds 2 MiB.")
    with path.open("rb") as stream:
        data = stream.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("The PNG exceeds 2 MiB.")
    with warnings.catch_warnings():
        warnings.simplefilter("error", Image.DecompressionBombWarning)
        with Image.open(io.BytesIO(data)) as image:
            width, height = image.size
            if image.format != "PNG" or getattr(image, "n_frames", 1) != 1:
                raise ValueError("A static PNG is required.")
            if not (1 <= width <= 2048 and 1 <= height <= 2048 and width * height <= 1048576):
                raise ValueError("The PNG exceeds the application's dimensions.")
            image.verify()
        with Image.open(io.BytesIO(data)) as image:
            rgba = image.convert("RGBA")
            background = Image.new("RGBA", rgba.size, "white")
            background.alpha_composite(rgba)
            symbols = zxingcpp.read_barcodes(
                background.convert("RGB"),
                formats=zxingcpp.BarcodeFormat.QRCode,
                try_rotate=True,
                try_downscale=False,
                try_invert=True,
                text_mode=zxingcpp.TextMode.Plain,
                return_errors=True,
            )
    if len(symbols) != 1:
        raise ValueError("Exactly one QR symbol must be detected.")
    symbol = symbols[0]
    expected_bytes = fixture["payload"].encode("ascii")
    if not symbol.valid or symbol.error is not None or symbol.format != zxingcpp.BarcodeFormat.QRCode:
        raise ValueError("The detected QR is not a valid QR Code symbol.")
    if symbol.bytes != expected_bytes or symbol.text != fixture["payload"]:
        raise ValueError("The decoded QR does not exactly equal the known fixture payload.")
    return {
        "file": path.name,
        "sha256": hashlib.sha256(data).hexdigest(),
        "bytes": len(data),
        "width": width,
        "height": height,
        "decoder": f"zxing-cpp {importlib.metadata.version('zxing-cpp')}",
        "pillow": importlib.metadata.version("Pillow"),
        "symbols": 1,
        "format": str(symbol.format),
        "namespace": fixture["namespace"],
        "participantId": fixture["participantId"],
        "payload": symbol.text,
        "exactTextAndBytes": True,
    }


def write_report(report, target=None):
    text = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    if target:
        Path(target).write_text(text, encoding="utf-8")
    print(text, end="")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("png", type=Path, help="PNG file actually saved/downloaded")
    parser.add_argument("--fixture", type=Path, default=DEFAULT_FIXTURE)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    try:
        write_report(verify_png(args.png, load_fixture(args.fixture)), args.report)
    except (OSError, ValueError, TypeError, RuntimeError, SyntaxError, Image.DecompressionBombError, Image.DecompressionBombWarning):
        print("QR verification failed: a single valid PNG QR must exactly match the known fixture.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
