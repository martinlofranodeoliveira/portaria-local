#!/usr/bin/env python3
"""Create the known demo QR with the independent ZXing-C++ encoder; never use application code."""

import argparse
from pathlib import Path
import sys

from PIL import Image
import zxingcpp

from check_qr import DEFAULT_FIXTURE, ROOT, load_fixture, verify_png, write_report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fixture", type=Path, default=DEFAULT_FIXTURE)
    parser.add_argument("--output", type=Path, default=ROOT / "fixtures/qr/external-person04.png")
    parser.add_argument("--report", type=Path)
    parser.add_argument("--blank-output", type=Path, help="Optional plain white PNG for a no-QR import check")
    args = parser.parse_args()
    try:
        fixture = load_fixture(args.fixture)
        barcode = zxingcpp.create_barcode(fixture["payload"], zxingcpp.BarcodeFormat.QRCode, ec_level="M")
        bitmap = zxingcpp.write_barcode_to_image(barcode, scale=8, add_hrt=False, add_quiet_zones=True)
        pixels = memoryview(bitmap)
        if pixels.format != "B" or pixels.ndim != 2:
            raise ValueError("The independent encoder did not return an 8-bit grayscale image.")
        height, width = pixels.shape
        image = Image.frombytes("L", (width, height), pixels.tobytes())
        args.output.parent.mkdir(parents=True, exist_ok=True)
        image.save(args.output, format="PNG")
        report = verify_png(args.output, fixture)
        report["encoder"] = report["decoder"]
        report["provenance"] = "ZXing-C++ encoder; not an application/browser download"
        report["errorCorrectionLevel"] = barcode.ec_level
        report["scale"] = 8
        report["quietZone"] = True
        if args.blank_output:
            args.blank_output.parent.mkdir(parents=True, exist_ok=True)
            Image.new("RGB", (320, 320), "white").save(args.blank_output, format="PNG")
        write_report(report, args.report)
    except (OSError, ValueError, TypeError, RuntimeError, SyntaxError):
        print("External QR generation failed.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
