"""Read browser downloads independently. Run with --prior12 to verify the earlier defects."""
import csv
from hashlib import sha256
import json
import os
from pathlib import Path
import runpy
import shutil
import sys
from tempfile import TemporaryDirectory

qa = Path(__file__).resolve().parent
prior = '--prior12' in sys.argv
folder = qa / ('release-' + os.getenv('CHANNEL', 'chrome') + ('-prior12' if prior else '') + '-results')
files = qa / 'postcodes'
check = runpy.run_path(str(qa / 'csv-check.py'))['check']
fixtures = list(files.rglob('*.pdf'))
assert len(fixtures) == len({sha256(f.read_bytes()).digest() for f in fixtures}) == 19


def table(f):
    assert f.read_bytes().startswith(b'\xef\xbb\xbf')
    with f.open(encoding='utf-8-sig', newline='') as src:
        reader = csv.DictReader(src, strict=True)
        rows = list(reader)
        assert all(None not in row and None not in row.values() for row in rows)
        if f.name.endswith('-report.csv'):
            assert reader.fieldnames == ['Source ID', 'Title', 'Start page', 'End page', 'Page range',
                                         'Finding', 'Referenced ID', 'Status', 'Decision note', 'Details']
        return rows


def unpack(f):
    raw = f.read_bytes()
    n = int.from_bytes(raw[:4], 'big')
    header = raw[4:n+4]
    meta = json.loads(header)
    assert meta['format'] == 'Folio 1.2'
    assert sha256(header).digest() == raw[n+4:n+36]
    pos = n + 36
    originals = []
    for item in meta['items']:
        b = raw[pos:pos+item['length']]
        assert sha256(b).hexdigest() == item['sha']
        originals.append(b)
        pos += item['length']
    assert pos == len(raw)
    return meta, originals


for letter in 'ABCDEF':
    marked = letter in ('BCE' if prior else 'ACDE')
    targets = [f'E{i:02d}' for i in range(1, 14)] + [('E15' if marked else 'E14')]
    inputs = [files / 'cases' / (letter + '.pdf')] + [files / 'common' / f'{i:02d}.pdf' for i in range(2, 15)]
    thirteen = folder / (letter + '-first13.folio')
    assert thirteen.read_bytes() == (folder / (letter + '-restored.folio')).read_bytes()
    meta, raw = unpack(thirteen)
    assert [item['id'] for item in meta['items']] == targets[:-1]
    assert raw == [f.read_bytes() for f in inputs[:-1]]
    for suffix in ['.folio', '.csv', '-direct.csv', '-report.csv']:
        assert (folder / (letter + '-separate' + suffix)).read_bytes() == (folder / (letter + '-batch' + suffix)).read_bytes()
    for mode in ['separate', 'batch']:
        tag = letter + '-' + mode
        snap, raw = unpack(folder / (tag + '.folio'))
        assert snap['items'][:13] == meta['items'] and snap['next'] == int(targets[-1][1:]) + 1
        assert [item['id'] for item in snap['items']] == targets
        assert raw == [f.read_bytes() for f in inputs]
        idx = folder / (tag + '.csv')
        assert idx.read_bytes() == (folder / (tag + '-direct.csv')).read_bytes()
        rows = table(idx)
        assert len(rows) == 14
        for page, (r, src, eid) in enumerate(zip(rows, inputs, targets), 2):
            assert r['Evidence ID'] == eid and r['Original filename'] == src.name
            assert r['Document date'] == '2025-03-12'
            assert r['SHA-256'] == sha256(src.read_bytes()).hexdigest()
            assert r['Start page'] == r['End page'] == str(page)
        report = table(folder / (tag + '-report.csv'))
        wanted = [('E01', '2', 'Unrecognised reference', 'E14'), ('E15', '15', 'Gap in evidence IDs', '')] if marked else []
        assert [(r['Source ID'], r['Page range'], r['Finding'], r['Referenced ID']) for r in report] == wanted
        for r in report:
            assert r['Status'] == 'Open' and not r['Decision note']
            assert r['Start page'] == r['End page'] == r['Page range']
            assert r['Title'] == rows[int(r['Start page'])-2]['Title']
    with TemporaryDirectory() as tmp:
        for src in inputs:
            shutil.copyfile(src, Path(tmp) / src.name)
        check(folder / (letter + '-separate.pdf'), folder / (letter + '-separate.csv'), Path(tmp))
print('PASS A–F. All originals, stable IDs, project checksums, 12 import flows, both index routes, exact report rows and six PDF exports.')

reference = (folder / 'unchanged-start.folio').read_bytes()
for form in ['details', 'rename']:
    for action in ['unchanged', 'reverted', 'normalised']:
        assert reference == (folder / ('after-' + form + '-' + action + '.folio')).read_bytes()
padded = folder / 'padded-after.folio'
assert unpack(padded)[0]['items'][0]['description'] == ('Line 1\nLine 2' if prior else '  Line 1\r\nLine 2  ')
assert unpack(padded)[0]['items'][1]['description'] == ('Synthetic \ufffd <example> & text' if prior else '\nSynthetic \0 <example> & text')
for eid in ['E05', 'E06']:
    assert (folder / ('whitespace-' + eid + '.folio')).read_bytes() == padded.read_bytes()
if not prior:
    checked = folder / 'sorted-with-check.folio'
    assert checked.read_bytes() == (folder / 'sorted-unchanged.folio').read_bytes()
    start, sources = unpack(checked)
    final, remaining = unpack(folder / 'removed-note.folio')
    assert sources == remaining
    doc = next(x for x in start['items'] if x['id'] == 'E06')
    assert doc.pop('reviews') == [dict(target='E09', checked=False, note='Locate sales email')]
    assert start == final
print('PASS matching original copies after both form paths. Verified the exact changes to stored metadata and notes.')
