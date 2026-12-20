"""Reconcile the fictional PDF, index, review log and originals without the app."""
from datetime import date, timedelta
from hashlib import sha256
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from pypdf import PdfReader

root = Path(__file__).resolve().parents[2]
sample = root / "samples"
fixtures = root / "src" / "fixtures"


def sheet(name):
    """Read the inline text and numeric cells written by this release."""
    with ZipFile(sample / name) as book:
        assert book.testzip() is None
        xml = ET.fromstring(book.read("xl/worksheets/sheet1.xml"))
        assert xml.find(".//{*}f") is None
        rows = [["".join(cell.itertext()) for cell in row]
                for row in xml.findall(".//{*}row")]
        return [dict(zip(rows[0], row, strict=True)) for row in rows[1:]]


index = sheet("Evidence_index.xlsx")
reviews = sheet("Review_report.xlsx")
pdf = PdfReader(sample / "Ellis_v_Northline_Fibre.pdf", strict=True)
assert len(pdf.pages) == 11 and not pdf.attachments
pages = [page.extract_text() for page in pdf.pages]
assert [r["Evidence ID"] for r in index] == [f"E{i:02}" for i in range(1, 8)]
assert [r["Source ID"] for r in reviews] == ["E05", "E06"]
assert all(r["Status"] == "Open" for r in reviews)
assert reviews[1]["Referenced ID"] == "E09" and "E09" in pages[9]
note = reviews[1]["Decision note"]
assert note == "Request the original sales email dated 20 January"
assert note not in str(index) and note not in str(pdf.metadata) + str(pdf.outline) + "".join(pages)
assert "18 March 2025" in pages[10] and "18 Mar 2025" in pages[0]

destinations = {pg.indirect_reference.idnum: i for i, pg in enumerate(pdf.pages, 1)}


def targets(pg):
    return [destinations[obj.get_object()["/Dest"][0].idnum] for obj in pg["/Annots"]]


starts = [int(r["Start page"]) for r in index]
assert targets(pdf.pages[0]) == starts
assert [pdf.get_destination_page_number(b) + 1 for b in pdf.outline] == [1] + starts
assert pages[0].rstrip().endswith("Page 1 of 11")
next_page = 2
for entry in index:
    ref = entry["Evidence ID"]
    source = fixtures / (ref + (".png" if ref == "E05" else ".pdf"))
    assert sha256(source.read_bytes()).hexdigest() == entry["SHA-256"], ref
    when = date(1899, 12, 30) + timedelta(days=int(entry["Document date"]))
    month = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()[when.month - 1]
    assert f"{when.day} {month} {when.year}" in pages[0]
    assert entry["Title"] in pages[0]
    count = 1 if ref == "E05" else len(PdfReader(source).pages)
    assert int(entry["Page count"]) == count and int(entry["Start page"]) == next_page
    for p in range(next_page, next_page + count):
        assert pages[p - 1].rstrip().endswith(f"{ref}\nPage {p} of 11")
        assert targets(pdf.pages[p - 1]) == [1]
    next_page += count
    assert int(entry["End page"]) == next_page - 1
assert next_page == 12
for row in reviews:
    item = next(e for e in index if e["Evidence ID"] == row["Source ID"])
    for col in ("Title", "Start page", "End page"):
        assert item[col] == row[col]
print("PASS 7 originals, 11 pages, bookmarks, links, Excel page ranges and two open findings.")
