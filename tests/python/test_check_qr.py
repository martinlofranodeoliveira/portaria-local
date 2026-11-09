from pathlib import Path
import sys
import tempfile
import unittest

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from check_qr import DEFAULT_FIXTURE, load_fixture, verify_png


class IndependentQrVerificationTests(unittest.TestCase):
    def test_known_external_png_has_one_exact_symbol(self):
        fixture = load_fixture(DEFAULT_FIXTURE)
        result = verify_png(ROOT / "fixtures/qr/external-person04.png", fixture)
        self.assertEqual(result["symbols"], 1)
        self.assertTrue(result["exactTextAndBytes"])
        self.assertEqual(result["payload"], "PORTARIA:1:oficina-demo-2026:pessoa-04")

    def test_blank_png_and_a_different_expected_payload_fail(self):
        fixture = load_fixture(DEFAULT_FIXTURE)
        with self.assertRaises(ValueError):
            verify_png(ROOT / "fixtures/qr/no-qr.png", fixture)
        fixture["payload"] = "PORTARIA:1:oficina-demo-2026:pessoa-05"
        with self.assertRaises(ValueError):
            verify_png(ROOT / "fixtures/qr/external-person04.png", fixture)

    def test_two_identical_symbols_are_rejected_as_ambiguous(self):
        fixture = load_fixture(DEFAULT_FIXTURE)
        with Image.open(ROOT / "fixtures/qr/external-person04.png") as source:
            image = Image.new("RGB", (source.width * 2 + 32, source.height), "white")
            image.paste(source, (0, 0))
            image.paste(source, (source.width + 32, 0))
            with tempfile.TemporaryDirectory() as directory:
                path = Path(directory) / "two-qr.png"
                image.save(path)
                with self.assertRaisesRegex(ValueError, "Exactly one"):
                    verify_png(path, fixture)


if __name__ == "__main__":
    unittest.main()
