"""Match a Folio CSV to its rendered document ranges and, optionally, the input files.

Usage: python csv-check.py bundle.pdf bundle.csv [source_directory]
For computer-readable PDFs in the generated fixtures the complete extracted text
must survive. For image-only pages the separate marker test in verify.py is used.
"""
import argparse
from collections import Counter
import csv
from datetime import date
from hashlib import sha256
from pathlib import Path
import re
from pypdf import PdfReader


def compact(s):
    return re.sub(r'\s+', '', s.replace('–', '-').replace('—', '-'))


def uk_date(iso):
    if not iso:
        return '-'
    d = date.fromisoformat(iso)
    months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()
    return f'{d.day} {months[d.month-1]} {d.year}'


def check(pdf_path, csv_path, folder):
    with csv_path.open('r', newline='', encoding='utf-8-sig') as f:
        table = csv.DictReader(f)
        assert table.fieldnames == ['Evidence ID','Title','Document date','Description','Start page',
                                    'End page','Page count','Original filename','SHA-256'], table.fieldnames
        rows = list(table)
    files = {}
    if folder is not None:
        for p in folder.iterdir():
            if p.is_file() and p.suffix.lower() in ('.pdf','.jpg','.jpeg','.png'):
                files[sha256(p.read_bytes()).hexdigest()] = p
    doc = PdfReader(pdf_path, strict=True)
    total = len(doc.pages)
    page_by_ref = {page.indirect_reference.idnum:i for i,page in enumerate(doc.pages, 1)}
    ids = [r['Evidence ID'] for r in rows]
    assert rows and all(ids) and len(set(ids)) == len(ids), ids
    first = int(rows[0]['Start page'])
    assert 1 < first <= total
    contents = ['' for _ in range(first)]
    links, toc_by_link = [], {}
    for page_no in range(1, first):
        page = doc.pages[page_no-1]
        text = compact(page.extract_text())
        assert text.endswith(compact(f'Contents Page {page_no} of {total}')), page_no
        contents[page_no] = text
        for annot in page['/Annots']:
            item = annot.get_object()
            assert item.get('/Subtype') == '/Link'
            dest = page_by_ref[item['/Dest'][0].idnum]
            links.append(dest)
            toc_by_link[dest] = page_no
    assert links == [int(r['Start page']) for r in rows], links
    bookmarks = doc.outline
    assert [doc.get_destination_page_number(b)+1 for b in bookmarks] == [1] + links
    pages_checked = 0
    cursor = first
    for r, bookmark in zip(rows, bookmarks[1:]):
        eid, title = r['Evidence ID'], r['Title']
        start, end, count = [int(r[k]) for k in ('Start page','End page','Page count')]
        assert cursor == start and end >= start and end-start+1 == count, (eid,start,end,count,cursor)
        cursor = end + 1
        assert compact(bookmark.title) == compact(eid + title), (eid, bookmark.title, title)
        toc = toc_by_link[start]
        span = str(start) if end==start else f'{start}-{end}'
        expected_row = compact(eid + title + uk_date(r['Document date']) + span)
        assert expected_row in contents[toc], (eid,expected_row,contents[toc])
        assert re.fullmatch('[a-f0-9]{64}', r['SHA-256']), eid
        source_pdf = None
        if folder is not None:
            assert r['SHA-256'] in files, (eid,'SHA-256 not matched to any source file')
            path = files[r['SHA-256']]
            if path.suffix.lower() == '.pdf':
                source_pdf = PdfReader(path)
                assert len(source_pdf.pages) == count, (eid,count)
            else:
                assert count == 1
        for p in range(start, end+1):
            page = doc.pages[p-1]
            words = compact(page.extract_text())
            suffix = compact(f'{eid} Page {p} of {total}')
            assert words.endswith(suffix), (eid,p,words[-55:])
            back_links = [page_by_ref[a.get_object()['/Dest'][0].idnum] for a in page['/Annots']]
            assert back_links == [toc], (eid,p,back_links)
            if source_pdf is not None:
                body = words[:-len(suffix)]
                expected_body = compact(source_pdf.pages[p-start].extract_text())
                assert expected_body == body, (eid,p,expected_body[:80],body[:80])
                pages_checked += 1
    assert cursor == total + 1
    duplicate_groups = sum(1 for c in Counter(r['SHA-256'] for r in rows).values() if c>1)
    print(f'PASS: {len(rows)} index records, {first-1} contents sheets, {total} footers, '
          f'{len(links)} contents links, {total-first+1} return links, {len(bookmarks)} bookmarks, '
          f'{duplicate_groups} groups of identical source hashes.')
    if files:
        print(f'All hashes matched files, all {pages_checked} PDF pages retained their extracted text.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pdf',type=Path)
    parser.add_argument('csv',type=Path)
    parser.add_argument('folder',type=Path,nargs='?')
    args = parser.parse_args()
    check(args.pdf,args.csv,args.folder)
