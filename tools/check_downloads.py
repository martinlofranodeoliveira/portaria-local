#!/usr/bin/env python3
"""Independently rebuild attendance from a downloaded JSON ledger and check both downloaded CSVs."""

import argparse
import csv
from datetime import date, datetime
import hashlib
import io
import json
from pathlib import Path
import re
import sys

MAX_JSON_BYTES = 2 * 1024 * 1024
ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,39}", re.ASCII)
DATE = re.compile(r"([0-9]{4})-([0-9]{2})-([0-9]{2})", re.ASCII)
UTC = re.compile(r"([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2}):([0-9]{2})\.([0-9]{3})Z", re.ASCII)
JS_WHITESPACE = "\u0009\u000a\u000b\u000c\u000d\u0020\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
ATTENDANCE_HEADER = ["id", "nome", "grupo", "situacao", "entrada_ativa_utc", "primeira_entrada_utc", "entradas_registradas", "anulacoes"]
HISTORY_HEADER = ["seq", "tipo", "id", "nome", "at_utc", "entrada_alvo", "motivo"]


def require(condition, message="The downloaded project violates the public contract."):
    if not condition:
        raise ValueError(message)


def fields(value, names):
    require(type(value) is dict and set(value) == set(names))


def identifier(value):
    require(type(value) is str and ID.fullmatch(value) is not None)


def text(value, limit, empty=False):
    require(type(value) is str and len(value) <= limit)
    require(all(ord(char) >= 32 and ord(char) != 127 and not 0xD800 <= ord(char) <= 0xDFFF for char in value))
    require((empty and value == "") or bool(value.strip(JS_WHITESPACE)))


def civil_date(value):
    require(type(value) is str)
    if value:
        parts = DATE.fullmatch(value)
        require(parts is not None)
        date(*(int(part) for part in parts.groups()))


def timestamp(value):
    require(type(value) is str)
    parts = UTC.fullmatch(value)
    require(parts is not None)
    year, month, day, hour, minute, second, millis = map(int, parts.groups())
    datetime(year, month, day, hour, minute, second, millis * 1000)


def rebuild(project):
    """Validate the closed schema and replay sequence order; never sort by the device's clock."""
    fields(project, ("version", "event", "participants", "history"))
    require(type(project["version"]) is int and project["version"] == 1)
    event = project["event"]
    fields(event, ("id", "name", "date"))
    identifier(event["id"])
    text(event["name"], 120)
    civil_date(event["date"])
    people = project["participants"]
    history = project["history"]
    require(type(people) is list and len(people) <= 300)
    require(type(history) is list and len(history) <= 5000)
    states = {}
    for person in people:
        fields(person, ("id", "name", "group"))
        identifier(person["id"])
        text(person["name"], 100)
        text(person["group"], 60, empty=True)
        require(person["id"] not in states)
        states[person["id"]] = {"id": person["id"], "name": person["name"], "group": person["group"], "activeEntrySeq": None, "activeCheckInAt": None, "firstCheckInAt": None, "checkIns": 0, "corrections": 0, "lastChangeAt": None}
    reversals = []
    previous_at = None
    for expected_seq, entry in enumerate(history, 1):
        fields(entry, ("seq", "kind", "participantId", "at", "targetSeq", "note"))
        require(type(entry["seq"]) is int and entry["seq"] == expected_seq)
        identifier(entry["participantId"])
        require(entry["participantId"] in states)
        require(type(entry["kind"]) is str and entry["kind"] in ("check_in", "void_entry"))
        timestamp(entry["at"])
        text(entry["note"], 200, empty=True)
        state = states[entry["participantId"]]
        if entry["kind"] == "check_in":
            require(entry["targetSeq"] is None and entry["note"] == "" and state["activeEntrySeq"] is None)
            state["activeEntrySeq"] = expected_seq
            state["activeCheckInAt"] = entry["at"]
            if state["firstCheckInAt"] is None:
                state["firstCheckInAt"] = entry["at"]
            state["checkIns"] += 1
        else:
            require(type(entry["targetSeq"]) is int and state["activeEntrySeq"] is not None and entry["targetSeq"] == state["activeEntrySeq"])
            text(entry["note"], 200)
            state["activeEntrySeq"] = None
            state["activeCheckInAt"] = None
            state["corrections"] += 1
        state["lastChangeAt"] = entry["at"]
        if previous_at is not None and entry["at"] < previous_at:
            reversals.append({"seq": expected_seq, "previousSeq": expected_seq - 1, "at": entry["at"], "previousAt": previous_at})
        previous_at = entry["at"]
    present = sum(state["activeEntrySeq"] is not None for state in states.values())
    totals = {
        "participants": len(people), "present": present, "absent": len(people) - present,
        "checkIns": sum(state["checkIns"] for state in states.values()),
        "corrections": sum(state["corrections"] for state in states.values()),
        "historyEvents": len(history), "clockReversals": reversals,
    }
    return list(states.values()), totals


def display_text(value):
    first = value.lstrip(JS_WHITESPACE)
    return "'" + value if first.startswith(("=", "+", "-", "@")) else value


def csv_bytes(rows):
    target = io.StringIO(newline="")
    writer = csv.writer(target, delimiter=",", quotechar='"', quoting=csv.QUOTE_ALL, lineterminator="\r\n")
    writer.writerows(rows)
    return b"\xef\xbb\xbf" + target.getvalue().encode("utf-8")


def expected_exports(project, states):
    attendance_rows = [ATTENDANCE_HEADER]
    for state in states:
        attendance_rows.append([
            state["id"], display_text(state["name"]), display_text(state["group"]),
            "presente" if state["activeEntrySeq"] is not None else "ausente",
            state["activeCheckInAt"] or "", state["firstCheckInAt"] or "", state["checkIns"], state["corrections"],
        ])
    names = {person["id"]: person["name"] for person in project["participants"]}
    history_rows = [HISTORY_HEADER]
    for entry in project["history"]:
        history_rows.append([entry["seq"], entry["kind"], entry["participantId"], display_text(names[entry["participantId"]]), entry["at"], entry["targetSeq"] if entry["targetSeq"] is not None else "", display_text(entry["note"])])
    return csv_bytes(attendance_rows), csv_bytes(history_rows)


def canonical_bytes(project):
    ordered = {
        "version": project["version"],
        "event": {key: project["event"][key] for key in ("id", "name", "date")},
        "participants": [{key: person[key] for key in ("id", "name", "group")} for person in project["participants"]],
        "history": [{key: entry[key] for key in ("seq", "kind", "participantId", "at", "targetSeq", "note")} for entry in project["history"]],
    }
    return (json.dumps(ordered, ensure_ascii=False, allow_nan=False, indent=2) + "\n").encode("utf-8")


def read_bounded(path, maximum):
    with Path(path).open("rb") as stream:
        data = stream.read(maximum + 1)
    require(len(data) <= maximum, "A downloaded file exceeds the verification limit.")
    return data


def file_result(path, data):
    return {"file": Path(path).name, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}


def verify_downloads(backup, attendance, history, roundtrip=None):
    backup_bytes = read_bounded(backup, MAX_JSON_BYTES)
    project = json.loads(backup_bytes.decode("utf-8"))
    states, totals = rebuild(project)
    require(backup_bytes == canonical_bytes(project), "The downloaded backup is not the canonical pretty-2/LF serialization.")
    expected_attendance, expected_history = expected_exports(project, states)
    attendance_bytes = read_bounded(attendance, 16 * 1024 * 1024)
    history_bytes = read_bounded(history, 16 * 1024 * 1024)
    require(attendance_bytes == expected_attendance, "The attendance CSV differs from the independently reconstructed ledger or export format.")
    require(history_bytes == expected_history, "The history CSV differs from the independently reconstructed ledger or export format.")
    result = {
        "verifier": "Python standard library; no application imports",
        "namespace": project["event"]["id"],
        "summary": totals,
        "activeEntries": [{"participantId": state["id"], "seq": state["activeEntrySeq"], "at": state["activeCheckInAt"]} for state in states if state["activeEntrySeq"] is not None],
        "backup": file_result(backup, backup_bytes),
        "attendanceCsv": file_result(attendance, attendance_bytes),
        "historyCsv": file_result(history, history_bytes),
        "exactCsvBytes": True,
        "canonicalBackup": True,
        "roundtripSameBytes": None,
        "clockSource": "timestamps supplied by the device; no verified time source asserted",
    }
    if roundtrip is not None:
        roundtrip_bytes = read_bounded(roundtrip, MAX_JSON_BYTES)
        require(roundtrip_bytes == backup_bytes, "The reimported/exported backup differs from the original bytes.")
        result["roundtrip"] = file_result(roundtrip, roundtrip_bytes)
        result["roundtripSameBytes"] = True
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("backup", type=Path)
    parser.add_argument("attendance", type=Path)
    parser.add_argument("history", type=Path)
    parser.add_argument("--roundtrip", type=Path, help="Backup downloaded after importing the first backup unchanged")
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    try:
        report = verify_downloads(args.backup, args.attendance, args.history, args.roundtrip)
        rendered = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
        if args.report:
            args.report.write_text(rendered, encoding="utf-8")
        print(rendered, end="")
    except (OSError, ValueError, TypeError, KeyError, OverflowError):
        print("Download verification failed: the project ledger, CSV exports or roundtrip bytes disagree with the public contract.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
