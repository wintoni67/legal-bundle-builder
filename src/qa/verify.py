"""Independently inspect the browser export of the alphabetical QA batch."""
from pathlib import Path
import argparse
import hashlib
import json
import re
import subprocess
import tempfile

import numpy as np
from PIL import Image
from pypdf import PdfReader


ROOT = Path(__file__).resolve().parent
MANIFEST = json.loads((ROOT / 'manifest.json').read_text('utf-8'))


def norm(text):
    return re.sub(r'\s+', ' ', text.replace('–', '-').replace('—', '-')).strip()


def target(page_refs, dest):
    if not dest:
        return 0
    dest = dest.get_object() if hasattr(dest, 'get_object') else dest
    return page_refs.get(dest[0].idnum, 0)


def render(path, total, first, failures):
    """Read colour controls in every source page, including the JPEG and PNG."""
    all_pages = [p for doc in MANIFEST for p in doc['pages']]
    with tempfile.TemporaryDirectory(dir=ROOT) as folder:
        cmd = ['pdftoppm', '-cropbox', '-scale-to', '320', '-png', str(path), str(Path(folder)/'v')]
        proc = subprocess.run(cmd, capture_output=True, check=True)
        warnings = [s for s in proc.stderr.decode('utf-8', 'replace').splitlines()
                    if 'No display font' not in s]
        if warnings:
            failures.append('Poppler warnings: ' + '; '.join(warnings[:5]))
        pngs = sorted(Path(folder).glob('v-*.png'), key=lambda p:int(p.stem.split('-')[-1]))
        assert len(pngs) == total, f'Poppler rendered {len(pngs)} pages, expected {total}.'
        for page_num, image in enumerate(pngs[first-1:], first):
            fixture = all_pages[page_num-first]
            rgb = np.asarray(Image.open(image).convert('RGB'))
            h,w = rgb.shape[:2]
            r,g,b = (rgb[:,:,i] for i in range(3))
            if fixture['variant'] == 'blank':
                if np.any(rgb[:round(h*.83),:,:] < 200):
                    failures.append(f'Unexpected item on blank p.{page_num}')
                continue
            if np.count_nonzero((r>210)&(g<50)&(b>210))>3:
                failures.append(f'Trim content leaked outside CropBox on p.{page_num}')
            locs = [
                (r>180)&(g<55)&(b<75),
                (r<70)&(g>130)&(b<110),
                (r<58)&(g<100)&(b>178),
                (r>205)&(g>95)&(g<175)&(b<70)
            ]
            for mask, xsign, ysign, tag in zip(locs, [-1,1,-1,1], [-1,-1,1,1],
                                              ('top left','top right','lower left','lower right')):
                y,x = np.where(mask)
                if (len(y)<5 or (x.mean()/w-.5)*xsign<.12 or (y.mean()/h-.48)*ysign<.09):
                    failures.append(f'Missing or misplaced {tag} registration mark on p.{page_num}')
    print(f'Rendered {total} pages. Checked corners of {len(all_pages)-1} pages and the blank sheet.')


def check(path, ids, skip_render, allow_no_links):
    failures = []
    pdf = PdfReader(path, strict=True)
    n = len(pdf.pages)
    toc_count = n - sum(len(doc['pages']) for doc in MANIFEST)
    assert 1 < toc_count < 10, f'Unexpected page count {n}. Check the batch and order.'
    text = [norm(page.extract_text()) for page in pdf.pages]
    page_refs = {page.indirect_reference.idnum:i for i, page in enumerate(pdf.pages, 1)}
    toc_text = ' '.join(text[:toc_count])
    links = []
    for page in pdf.pages[:toc_count]:
        for ref in page.get('/Annots',[]):
            obj = ref.get_object()
            dest = obj.get('/Dest') or obj.get('/A',{}).get('/D')
            if obj.get('/Subtype') == '/Link':
                links.append(target(page_refs, dest))
    for i, words in enumerate(text, 1):
        if not re.search(fr'Page\s*{i}\s+of\s+{n}(?!\d)', words, re.I):
            failures.append(f'Missing page number {i} of {n}: {words[-100:]}')
    next_page = toc_count+1
    expected_targets = []
    marker_count = 0
    for index, doc in enumerate(MANIFEST, 1):
        src = ROOT/'batch'/doc['filename']
        if hashlib.sha256(src.read_bytes()).hexdigest() != doc['digest']:
            failures.append(f'Source bytes changed for {src.name}')
        evidence_id = ids % index
        start = next_page
        end = start + len(doc['pages']) - 1
        expected_targets.append(start)
        span = fr'{start}\s*-\s*{end}' if start != end else str(start)
        if not re.search(fr'(?<![a-zA-Z0-9]){re.escape(evidence_id)}(?![a-zA-Z0-9]).{{0,150}}?(?<!\d){span}(?!\d)', toc_text):
            failures.append(f'Missing index item {evidence_id}, expected range {start}-{end}.')
        for rec in doc['pages']:
            words = text[next_page-1]
            expected = [rec['marker']] if rec['marker'] else []
            actual = re.findall(r'REC-\d\d-\d\d', words)
            if actual != expected:
                failures.append(f'Source text mismatch p.{next_page}: {actual} vs {expected}')
            if expected:
                marker_count += 1
            if not re.search(fr'(?<![a-zA-Z0-9]){re.escape(evidence_id)}(?![a-zA-Z0-9])', words):
                failures.append(f'Evidence ID {evidence_id} missing on p.{next_page}.')
            next_page += 1
    if links != expected_targets and not (allow_no_links and not links):
        failures.append(f'Expected contents links {expected_targets} but got {links}')
    bookmarks = [pdf.get_destination_page_number(dest)+1 for dest in pdf.outline if not isinstance(dest,list)]
    if bookmarks and bookmarks not in (expected_targets, [1]+expected_targets):
        failures.append(f'Inconsistent bookmarks: {bookmarks}')
    print(f'Checked {len(MANIFEST)} files, {n} footers, {toc_count} contents pages, {len(links)} links, '
          f'{len(bookmarks)} bookmarks, {marker_count} distinct source text markers.')
    if not skip_render:
        render(path, n, toc_count+1, failures)
    if failures:
        print('Example contents text:', ascii(toc_text[:320]))
        for failure in failures[:18]:
            print(ascii(failure))
        raise SystemExit(f'FAILED: {len(failures)} discrepancies.')
    print('PASS: ' + path.name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('path', nargs='?', type=Path, default=ROOT/'assembled.pdf')
    parser.add_argument('--ids', default='E%02d')
    parser.add_argument('--skip-render', action='store_true')
    parser.add_argument('--allow-no-links',action='store_true')
    args = parser.parse_args()
    check(args.path.resolve(), args.ids, args.skip_render, args.allow_no_links)
