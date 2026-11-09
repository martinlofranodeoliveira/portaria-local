import copy
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))
from check_downloads import canonical_bytes, expected_exports, rebuild, verify_downloads


def example():
    return {
        "version": 1,
        "event": {"id": "test-event", "name": "Teste fictício", "date": "2024-02-29"},
        "participants": [{"id": "a", "name": "Alex Silva", "group": ""}, {"id": "b", "name": "Alex Silva", "group": ""}],
        "history": [
            {"seq": 1, "kind": "check_in", "participantId": "a", "at": "2026-01-15T12:00:00.000Z", "targetSeq": None, "note": ""},
            {"seq": 2, "kind": "void_entry", "participantId": "a", "at": "2026-01-15T12:01:00.000Z", "targetSeq": 1, "note": "Identificação corrigida"},
            {"seq": 3, "kind": "check_in", "participantId": "a", "at": "2026-01-15T11:59:00.000Z", "targetSeq": None, "note": ""},
        ],
    }


class LedgerVerificationTests(unittest.TestCase):
    def test_replay_uses_ids_and_sequence_preserving_original_entry(self):
        project = example()
        before = copy.deepcopy(project)
        states, totals = rebuild(project)
        self.assertEqual(project, before)
        self.assertEqual(totals["present"], 1)
        self.assertEqual(totals["absent"], 1)
        self.assertEqual(totals["checkIns"], 2)
        self.assertEqual(totals["corrections"], 1)
        self.assertEqual(totals["historyEvents"], 3)
        self.assertEqual(totals["clockReversals"], [{"seq": 3, "previousSeq": 2, "at": "2026-01-15T11:59:00.000Z", "previousAt": "2026-01-15T12:01:00.000Z"}])
        self.assertEqual(states[0]["activeEntrySeq"], 3)
        self.assertEqual(states[0]["firstCheckInAt"], "2026-01-15T12:00:00.000Z")
        self.assertEqual(states[1]["activeEntrySeq"], None)

    def test_rejects_ambiguous_ledger_and_false_types(self):
        mutations = [
            lambda p: p.update(version=True),
            lambda p: p.update(extra=1),
            lambda p: p["event"].update(date="2026-02-29"),
            lambda p: p["participants"][1].update(id="a"),
            lambda p: p["participants"][0].update(name="bad\nname"),
            lambda p: p["participants"][0].update(group="   "),
            lambda p: p["history"][0].update(seq=True),
            lambda p: p["history"][0].update(at="2026-01-15T24:00:00.000Z"),
            lambda p: p["history"][1].update(participantId="b"),
            lambda p: p["history"][1].update(targetSeq=True),
            lambda p: p["history"][1].update(targetSeq=3),
            lambda p: p["history"][1].update(note=" "),
            lambda p: p["history"][2].update(seq=4),
            lambda p: p["history"][2].update(participantId="unknown"),
            lambda p: p["history"][1].update(kind="check_in", targetSeq=None, note=""),
        ]
        for mutate in mutations:
            with self.subTest(mutation=mutate):
                project = example()
                mutate(project)
                with self.assertRaises((ValueError, TypeError)):
                    rebuild(project)

    def test_csv_preserves_names_and_protects_formula_prefixes(self):
        project = example()
        project["participants"][0]["name"] = '  =SUM(1,2)'
        project["participants"][0]["group"] = '@grupo'
        project["history"][1]["note"] = '\ufeff+motivo "certo"'
        states, _ = rebuild(project)
        attendance, history = expected_exports(project, states)
        self.assertTrue(attendance.startswith(b'\xef\xbb\xbf"id","nome"'))
        self.assertIn(b'"\'  =SUM(1,2)","\'@grupo","presente"', attendance)
        self.assertIn('\'\ufeff+motivo ""certo""'.encode("utf-8"), history)
        self.assertNotIn(b"\n", attendance.replace(b"\r\n", b""))
        self.assertEqual(project["participants"][0]["name"], '  =SUM(1,2)')

    def test_real_files_require_exact_csv_and_roundtrip_bytes(self):
        project = example()
        states, _ = rebuild(project)
        attendance_bytes, history_bytes = expected_exports(project, states)
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory)
            backup, attendance, history, roundtrip = [folder / name for name in ("backup.json", "attendance.csv", "history.csv", "roundtrip.json")]
            backup.write_bytes(canonical_bytes(project))
            attendance.write_bytes(attendance_bytes)
            history.write_bytes(history_bytes)
            roundtrip.write_bytes(backup.read_bytes())
            report = verify_downloads(backup, attendance, history, roundtrip)
            self.assertTrue(report["roundtripSameBytes"])
            self.assertTrue(report["exactCsvBytes"])
            self.assertEqual(report["activeEntries"], [{"participantId": "a", "seq": 3, "at": "2026-01-15T11:59:00.000Z"}])
            attendance.write_bytes(attendance_bytes.replace(b'"presente"', b'"ausente"'))
            with self.assertRaises(ValueError):
                verify_downloads(backup, attendance, history)
            attendance.write_bytes(attendance_bytes)
            history.write_bytes(history_bytes.replace(b"\r\n", b"\n"))
            with self.assertRaises(ValueError):
                verify_downloads(backup, attendance, history)
            history.write_bytes(history_bytes)
            roundtrip.write_bytes(backup.read_bytes() + b"\n")
            with self.assertRaises(ValueError):
                verify_downloads(backup, attendance, history, roundtrip)
            backup.write_bytes(b"\xff")
            with self.assertRaises(ValueError):
                verify_downloads(backup, attendance, history)


if __name__ == "__main__":
    unittest.main()
