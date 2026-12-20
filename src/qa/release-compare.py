"""Optional comparison of earlier reference exports and the 1.2.1 browser results.

Pass pairs of baseline and current output directories. Each current directory
must already have completed the release tests. No browser or network is used.
"""
import argparse
from hashlib import sha256
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from pypdf import PdfReader
from pypdf.generic import ArrayObject, ByteStringObject, DictionaryObject, IndirectObject, StreamObject


def digest(data):
    return sha256(data).digest()


markers = [s.encode(fmt) for fmt in ['utf-8', 'utf-16-be', 'utf-16-le'] for s in [
    'Request the original sales email', 'Compared with the March bill',
    'Manually checked', 'Unrecognised reference', 'Private target marker', 'Decision note'
]]


def inspect(pdf):
    """Compare the logical objects, including data inside compressed object streams."""
    reader = PdfReader(pdf, strict=True)
    ids = {(n, gen) for gen, xref in reader.xref.items() if gen != 65535 for n in xref if n}
    ids.update((n, 0) for n in reader.xref_objStm)
    info = reader.trailer['/Info']

    def clean(data):
        assert not any(value in data for value in markers), pdf

    def normalise(obj):
        if isinstance(obj, IndirectObject):
            return ('ref', obj.idnum, obj.generation)
        if isinstance(obj, DictionaryObject):
            fields = tuple((k, normalise(v)) for k, v in sorted(obj.items())
                           if obj is not info or k not in ['/CreationDate', '/ModDate'])
            if isinstance(obj, StreamObject):
                data = obj.get_data()
                clean(data)
                return ('stream', fields, digest(data))
            return ('dict', fields)
        if isinstance(obj, ArrayObject):
            return tuple(normalise(v) for v in list.__iter__(obj))
        if isinstance(obj, ByteStringObject):
            clean(bytes(obj))
            return ('bytes', digest(obj))
        clean(str(obj).encode())
        return (type(obj).__name__, str(obj))

    logical = {}
    fonts = set()
    for n, gen in sorted(ids):
        obj = reader.get_object(IndirectObject(n, gen, reader))
        if isinstance(obj, DictionaryObject):
            if obj.get('/Type') == '/Font':
                fonts.add(str(obj.get('/BaseFont')))
            if obj.get('/Type') in ['/XRef', '/ObjStm']:
                # Cross-reference offsets can vary. Check the decoded container
                # for markers and compare the individual member objects above.
                clean(obj.get_data())
                continue
        logical[n, gen] = normalise(obj)
    assert not reader.attachments and not reader.get_fields()
    return logical, fonts


def render(pdf):
    with TemporaryDirectory() as tmp:
        prefix = Path(tmp) / 'page'
        result = subprocess.run(['pdftoppm', '-scale-to', '920', '-png', str(pdf), str(prefix)],
                                check=True, capture_output=True)
        for line in result.stderr.decode(errors='replace').splitlines():
            assert 'No display font' in line and any(s in line for s in ['Symbol', 'ArialUnicode']), line
            warnings.add(line)
        pages = sorted(Path(tmp).glob('page-*.png'))
        assert len(pages) == 11, pdf
        return [digest(p.read_bytes()) for p in pages]


args = argparse.ArgumentParser(description=__doc__)
args.add_argument('pairs', type=Path, nargs='+', help='alternating baseline and current directories')
args.add_argument('--delivery', type=Path, help='optional folder of release samples')
params = args.parse_args()
if len(params.pairs) % 2:
    args.error('Supply pairs of baseline and current directories.')

old, new = params.pairs[:2]
expected, fonts = inspect(old / 'corrected.pdf')
warnings = set()
pages = render(old / 'corrected.pdf')
index = (old / 'corrected.csv').read_bytes()
report = (new / 'sample-review.csv').read_bytes()
snapshot = (new / 'sample-project.folio').read_bytes()
checked = 0
for previous, current in zip(params.pairs[::2], params.pairs[1::2]):
    assert (current / 'sample-project.folio').read_bytes() == snapshot
    assert (current / 'sample-review.csv').read_bytes() == report
    sets = [(previous, 'corrected')] + [(current, tag) for tag in
           ['corrected', 'sample', 'checked', 'reopened', 'reopened-check']]
    for root, tag in sets:
        pdf = root / (tag + '.pdf')
        assert (root / (tag + '.csv')).read_bytes() == index, pdf
        assert inspect(pdf) == (expected, fonts), pdf
        if tag == 'sample' or root == previous:
            assert render(pdf) == pages, pdf
        checked += 1

if params.delivery:
    pdf = params.delivery / 'Folio 1.2.1 - Sample bundle.pdf'
    assert pdf.read_bytes() == (new / 'sample.pdf').read_bytes()
    assert inspect(pdf) == (expected, fonts) and render(pdf) == pages
    assert (params.delivery / 'Folio 1.2.1 - Evidence index.csv').read_bytes() == index
    assert (params.delivery / 'Folio 1.2.1 - Review report.csv').read_bytes() == report
    print('PASS three delivered samples match the first candidate run.')

for warning in sorted(warnings):
    print('Poppler diagnostic:', warning)
print('PASS', checked, 'PDFs with', len(expected), 'matching logical objects per file, excluding Info timestamps.')
print('PASS baseline and sample renders, evidence CSVs, candidate review CSVs and saved projects match.')
print('Sample fonts:', ', '.join(sorted(fonts)))
