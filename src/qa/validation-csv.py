"""Independently verify the output of validation-browser.cjs using Python's CSV reader."""
from pathlib import Path
import csv
import json

folder = Path(__file__).resolve().parent / "validation-results"
filename = folder / "spreadsheet.csv"
hashes = json.loads((folder / "source-hashes.json").read_text(encoding="utf-8"))
assert filename.read_bytes().startswith(b"\xef\xbb\xbf"), "Expected a UTF-8 BOM"
with filename.open("r", encoding="utf-8-sig", newline="") as file:
    rows = list(csv.reader(file, strict=True))
assert len(rows) == 5 and all(len(r) == 9 for r in rows), "Invalid quoting or field count"
assert rows[0] == [
    "Evidence ID", "Title", "Document date", "Description", "Start page",
    "End page", "Page count", "Original filename", "SHA-256"
]
expected = [
    ["E01", "'\u200b=SUM(1,2)", "2024-07-01", "'＝SUM(4,5)", "2", "2", "1", "'＝1.pdf", hashes[0]],
    ["E03", 'Quoted "title", £3', "2024-07-01", 'line A\n=1+2,"quoted"', "3", "3", "1", "'＋2.pdf", hashes[1]],
    ["E05", "'＠A1", "2024-06-04", "'+1", "4", "4", "1", "'-4.pdf", hashes[3]],
    ["E04", "'-19", "", "'\u2060@A1", "5", "5", "1", "'@3.pdf", hashes[2]],
]
for i, (actual, reference) in enumerate(zip(rows[1:], expected), 1):
    assert actual == reference, (i, ascii(actual), ascii(reference))
print("PASS: 4 downloaded CSV entries, 36 data cells. UTF-8, formula guards, quotes, multiline descriptions, IDs, dates, ranges, original filenames and SHA-256 match.")

