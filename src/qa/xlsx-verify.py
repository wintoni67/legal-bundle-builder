"""Read paired XLSX and CSV exports from xlsx-unit.cjs with the standard library."""
import base64
import csv
import datetime as dt
import io
import json
import re
import sys
import unicodedata
import xml.etree.ElementTree as ET
import zipfile

NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
INDEX = ['Evidence ID', 'Title', 'Document date', 'Description', 'Start page', 'End page',
         'Page count', 'Original filename', 'SHA-256']
REVIEW = ['Source ID', 'Title', 'Start page', 'End page', 'Page range', 'Finding',
          'Referenced ID', 'Status', 'Decision note', 'Details']


def verify(case):
    report = case['report']
    values = list(csv.reader(io.StringIO(case['csv'].lstrip('\ufeff'), newline='')))
    fields = REVIEW if report else INDEX
    assert values[0] == fields
    with zipfile.ZipFile(io.BytesIO(base64.b64decode(case['xlsx']))) as archive:
        assert archive.testzip() is None
        names = archive.namelist()
        assert len(set(names)) == len(names)
        assert not any(('externalLinks' in n or 'vbaProject' in n) for n in names)
        parts = {n: archive.read(n) for n in names}
    if not report:
        assert all(b'PRIVATE_' not in data for data in parts.values())
    xml = {n: ET.fromstring(data) for n, data in parts.items() if n.endswith(('.xml', '.rels'))}
    assert all(el.get('TargetMode') != 'External' for part in xml.values() for el in part.iter())
    assert len(xml['xl/workbook.xml'].findall('.//' + NS + 'sheet')) == 1
    sheet = xml['xl/worksheets/sheet1.xml']
    assert not sheet.findall('.//' + NS + 'f'), 'No formulas in exported text'
    assert not sheet.findall('.//' + NS + 'hyperlink')
    pane = sheet.find('.//' + NS + 'pane')
    assert pane.get('state') == 'frozen' and pane.get('ySplit') == '1'
    ref = 'A1:' + chr(64 + len(fields)) + str(len(values))
    assert sheet.find(NS + 'autoFilter').get('ref') == ref
    assert len(sheet.find(NS + 'sheetData')) == len(values)
    styles = xml['xl/styles.xml']
    codes = {n.get('numFmtId'): n.get('formatCode') for n in styles.findall('.//' + NS + 'numFmt')}
    xfs = styles.find(NS + 'cellXfs')
    cells = {c.get('r'): c for c in sheet.iter(NS + 'c')}
    for i, row in enumerate(values, 1):
        assert len(row) == len(fields)
        for j, (field, expected) in enumerate(zip(fields, row)):
            address = chr(65 + j) + str(i)
            cell = cells.pop(address, None)
            if cell is None:
                assert expected == '', address
                continue
            date = None
            if i > 1 and field == 'Document date' and expected >= '1900-01-01':
                try:
                    date = dt.date.fromisoformat(expected)
                except ValueError:
                    pass
            if i > 1 and (date or field in ('Start page', 'End page', 'Page count')):
                assert cell.get('t', 'n') == 'n', address
                actual = int(cell.findtext(NS + 'v'))
                if date:
                    serial = (date - dt.date(1899, 12, 31)).days + int(date >= dt.date(1900, 3, 1))
                    assert actual == serial, (address, actual, serial)
                    style = xfs[int(cell.get('s'))]
                    assert codes[style.get('numFmtId')].lower() == 'yyyy-mm-dd'
                else:
                    assert actual == int(expected), address
                continue
            if expected == '' and not ''.join(cell.itertext()):
                continue
            assert cell.get('t') == 'inlineStr', address
            text = ''.join(n.text or '' for n in cell.iter(NS + 't'))
            # SpreadsheetML escapes must preserve literal strings such as _x0041_.
            actual = re.sub(r'_x([0-9a-fA-F]{4})_', lambda m: chr(int(m[1], 16)), text)
            # CSV adds a protective apostrophe. Native text cells must store the original.
            if re.match(r"^'[\s\u200b]*[+=@-]", unicodedata.normalize('NFKC', expected)):
                expected = expected[1:]
            assert actual == expected, (address, actual, expected)
    assert not cells, list(cells)[:3]
    return values[1:]


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Run the XLSX checks with assertions enabled.')
    index, review, empty, reverse, long_report = [verify(case) for case in json.load(sys.stdin.buffer)]
    assert len(index) == 15 and index[0][:2] == ['0007', "'=SUM(2,3)"]
    assert index[0][4:7] == ['3', '3', '1'] and index[1][4:7] == ['4', '6', '3']
    assert reverse[-1][0] == '0007' and reverse[-1][4:7] == ['19', '19', '1']
    assert review[0][0] == '0007' and review[0][7:9] == ['Manually checked', "'=1+2\nPRIVATE_391"]
    assert review[1][4:5] == ['4–6'] and review[1][6:9] == ['X88', 'Open', '']
    assert review[2][6:9] == ['X89', 'Open', 'PRIVATE_842, "follow up"']
    assert empty == []
    assert len(long_report) == 2050
    for i, row in enumerate(long_report):
        target = f'X{i:04d}'
        assert row[6] == target
        assert row[8] == ('Follow up ' + target if i < 2000 else '')
    print('PASS XLSX index and report, CSV parity, order, typed dates and pages, literal text, privacy, '
          'empty findings, oversized field rejection and 2,050 findings with 2,000 notes.')
