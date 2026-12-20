"""Independent checks of browser downloads from patch-browser.cjs, including 1.1.1 reproduction."""
import csv, hashlib, os, runpy, subprocess, sys
from io import BytesIO
from pathlib import Path
from pypdf import PdfReader
from PIL import Image
import numpy as np

base = Path(__file__).resolve().parent
prior = '--reproduce' in sys.argv
channel = os.getenv('CHANNEL', 'chrome')
out = base / ('patch-' + channel + ('-baseline' if prior else '') + '-results')
check_csv = runpy.run_path(str(base / 'csv-check.py'))['check']

def page_pixels(pdf, n):
    result = subprocess.run(['pdftoppm','-png','-singlefile','-scale-to','870','-f',str(n),'-l',str(n),str(pdf)],
                            check=True, capture_output=True)
    return np.asarray(Image.open(BytesIO(result.stdout)).convert('RGB'), dtype=np.int16)

def records(tag):
    with (out / (tag+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        return list(csv.DictReader(f,strict=True))

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

for tag in ['comment','layers','both','plain','restored']:
    check_csv(out/(tag+'.pdf'),out/(tag+'.csv'),base.parent/'fixtures' if tag=='restored' else None)
rows=records('restored')
order = ['E01','E02','E03','E08','E04','E05','E06','E07'] if prior else [f'E{i:02}' for i in range(1,9)]
assert [r['Evidence ID'] for r in rows]==order
ranges={r['Evidence ID']:(r['Start page'],r['End page']) for r in rows}
assert ranges['E08']==(('6','6') if prior else ('12','12'))
assert ranges['E04']==(('7','8') if prior else ('6','7'))
print('Manual order PDF and CSV, E04 and E08 ranges',ranges['E04'],ranges['E08'])

if not prior:
    check_csv(out/'sorted.pdf',out/'sorted.csv',base.parent/'fixtures')
    assert [r['Evidence ID'] for r in records('sorted')]==['E01','E02','E03','E08','E04','E05','E06','E07']
    check_csv(out/'custom-edited.pdf',out/'custom-edited.csv',None)
    edited=records('custom-edited')
    assert [r['Evidence ID'] for r in edited]==['E04','ZZ2','E01','E03','E05']
    assert edited[1]['Title']=='Edited while sorted' and edited[1]['Document date']=='2024-06-02'
    files=['name/Unrelated bill.pdf','postcode/02 Record.pdf','postcode/01 Record.pdf',
           'postcode/03 Record.pdf','controls/Ordinary letter.pdf']
    assert [r['SHA-256'] for r in edited]==[digest(base/'cases'/s) for s in files]
    print('PASS date-sorted and custom restored exports retained identifiers, metadata, hashes and link targets')

originals={'comment':base/'cases/comment/Annotated letter.pdf',
           'layers':base/'cases/layers/Layered letter.pdf',
           'plain':base/'cases/controls/Ordinary letter.pdf'}
for tag, sequence in [('comment',['comment']),('layers',['layers']),('both',['comment','layers']),('plain',['plain'])]:
    path=out/(tag+'.pdf')
    result=PdfReader(path,strict=True)
    page=1
    converted=0
    assert len(sequence)==len(records(tag))
    for kind,row in zip(sequence,records(tag)):
        assert row['SHA-256']==digest(originals[kind])
        source=PdfReader(originals[kind],strict=True)
        for offset,original in enumerate(source.pages):
            marker=('RiverMarker589','BirchMarker463')[offset] if kind!='plain' else 'ordinary correspondence'
            assert marker.lower() in original.extract_text().lower()
            sheet=result.pages[page]
            text=sheet.extract_text().strip()
            footer=f"Page {page+1} of {len(result.pages)}"
            assert text.endswith(footer)
            body=text.removesuffix(footer).strip().removesuffix(row['Evidence ID']).strip()
            raster=kind=='layers' or kind=='comment' and offset==0
            if raster:
                assert not body,(tag,page,body)
                converted+=1
            else:
                assert marker.lower() in body.lower(),(tag,page,body)
            if kind!='plain':
                # Locate the marker line and the annotation icon or optional line,
                # away from the searchable Folio footer and the letterhead.
                a=page_pixels(path,page+1)
                assert a.shape[0]==870
                assert (a[238:258,195:263,0]<170).sum()>28,(tag,page,'missing marker ink')
                if kind=='comment' and offset==0:
                    r,g,b=a[230:260,510:549].transpose(2,0,1)
                    assert ((r>180)&(g>180)&(b<120)).sum()>40,'No comment icon'
                if kind=='layers' and offset==0:
                    r,g,b=a[300:319,75:410].transpose(2,0,1)
                    assert ((b>160)&(b-r>90)).sum()>350,'No layer line'
                    assert (a[264:282,70:282,0]<170).sum()>70,'No visible layer label'
            page+=1
    assert page==len(result.pages)
    assert converted==dict(comment=1,layers=2,both=3,plain=0)[tag]
    print('PASS',tag,converted,'of',page-1,'source pages converted, original hashes, visible ink and body extraction checked separately from footers')

