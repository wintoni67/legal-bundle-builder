"""Read the saved file formats independently of Folio's browser code."""
import csv
from hashlib import sha256
import json
import os
from pathlib import Path
import runpy
import subprocess
import tempfile
from pypdf import PdfReader

base=Path(__file__).resolve().parent
out=base/('release-'+os.getenv('CHANNEL','chrome')+'-results')
fixtures=base.parent/'fixtures'
check=runpy.run_path(str(base/'csv-check.py'))['check']
follow='Request the original sales email dated 20 January'
decision='Compared with the March bill. £36 by Direct Debit on 7 March 2025, reference 475261.'
def table(name):
    f=out/(name+'.csv')
    assert f.read_bytes().startswith(b'\xef\xbb\xbf')
    with f.open('r',encoding='utf-8-sig',newline='') as src:
        rows=list(csv.DictReader(src,strict=True))
    assert all(None not in r and None not in r.values() for r in rows)
    return rows

def unpack(f):
    raw=f.read_bytes()
    n=int.from_bytes(raw[:4],'big')
    h=raw[4:4+n]
    meta=json.loads(h)
    assert json.loads(h)['format']=='Folio 1.2'
    assert sha256(h).digest()==raw[n+4:n+36]
    off=n+36
    for item in meta['items']:
        data=raw[off:off+item['length']]
        assert len(data)==item['length'] and sha256(data).hexdigest()==item['sha']
        yield item,data
        off+=item['length']
    assert off==len(raw)

def rendered(pdf):
    with tempfile.TemporaryDirectory() as tmp:
        prefix=Path(tmp)/'page'
        result=subprocess.run(['pdftoppm','-scale-to','850','-png',str(pdf),str(prefix)],check=True,capture_output=True)
        for line in result.stderr.decode(errors='replace').splitlines():
            assert 'No display font for' in line and any(s in line for s in ['Symbol','ArialUnicode']),line
        pages=sorted(Path(tmp).glob('page-*.png'))
        assert len(pages)==11
        return [sha256(p.read_bytes()).hexdigest() for p in pages]

def inspect_demo(tag,manual,ordered=True):
    standard=out/(tag+'.csv')
    pdf=out/(tag+'.pdf')
    check(pdf,standard,fixtures)
    p=PdfReader(pdf,strict=True)
    assert len(p.pages)==11 and len(p.outline)==8
    assert not p.attachments
    text=[page.extract_text() for page in p.pages]
    for marker in [follow,decision,'Manually checked','Unrecognised reference','Manual review required','Private target marker']:
        assert marker not in str(p.metadata)+str(p.outline)+''.join(text)
        assert marker not in standard.read_text(encoding='utf-8-sig')
        for enc in ['utf-8','utf-16-be']:
            assert marker.encode(enc) not in pdf.read_bytes()
            assert all(marker.encode(enc) not in pg.get_contents().get_data() for pg in p.pages)
    entries={r['Evidence ID']:r for r in table(tag)}
    assert len(entries)==7 and entries['E07']['Document date']=='2025-03-18'
    if ordered:
        assert list(entries)==[f'E{i:02}' for i in range(1,8)]
        assert entries['E07']['Start page']==entries['E07']['End page']=='11'
        assert '18 March 2025' in text[10] and '18 Mar 2025' in text[0]
        assert 'E09 Sales email of 20 January Eligibility for the offer' in text[9]
        assert 'E08' not in ''.join(text)
        assert [p.get_destination_page_number(item)+1 for item in p.outline]==[1,2,3,5,6,8,9,11]
    report=table(tag+'-review')
    assert len(report)==2
    for r in report:
        item=entries[r['Source ID']]
        for field in ['Title','Start page','End page']:
            assert item[field]==r[field]
        assert r['Page range']==(r['Start page'] if r['Start page']==r['End page'] else r['Start page']+'–'+r['End page'])
    scan,ref=sorted(report,key=lambda r:r['Source ID'])
    assert ref['Source ID']=='E06' and ref['Referenced ID']=='E09' and ref['Status']=='Open'
    assert ref['Decision note']==follow and 'missing' in ref['Details']
    assert scan['Source ID']=='E05' and not scan['Referenced ID']
    assert scan['Status']==('Manually checked' if manual else 'Open')
    assert scan['Decision note']==('' if tag=='sample' else decision)
    if ordered:
        assert scan['Page range']=='8' and ref['Page range']=='9–10'
    return entries

for name in ['sample','checked','reopened','reopened-check','sorted','cancelled']:
    inspect_demo(name,name not in ['sample','reopened-check'],name not in ['sorted','cancelled'])
assert table('corrected')==table('direct')==table('sample')==table('checked')==table('reopened')==table('reopened-check')
assert table('checked-review')==table('reopened-review')
baseline=rendered(out/'corrected.pdf')
for tag in ['sample','checked','reopened','reopened-check']:
    assert (out/(tag+'.csv')).read_bytes()==(out/'corrected.csv').read_bytes()
    assert rendered(out/(tag+'.pdf'))==baseline
for tag in ['before-notes','sample-project','checked-project','sorted-project']:
    data=list(unpack(out/(tag+'.folio')))
    assert len(data)==7
    for m,raw in data:
        src=fixtures/(m['id']+('.png' if m['id']=='E05' else '.pdf'))
        assert raw==src.read_bytes()
        expected=[]
        if m['id']=='E06' and tag!='before-notes':expected=[dict(target='E09',checked=False,note=follow)]
        if m['id']=='E05' and tag in ['checked-project','sorted-project']:expected=[dict(target='',checked=True,note=decision)]
        assert m.get('reviews',[])==expected
print('PASS seven original byte streams in four projects. All five 11-page render sets and evidence CSV bytes match. Review status and private notes isolated.')

multi=table('multiple-findings')
assert len(multi)==3
assert {(r['Referenced ID'],r['Status'],r['Decision note']) for r in multi}=={
    ('','Manually checked','Revised decision'),('AB_23','Open','Check E02 in the private log'),('E99','Open','')}
assert all(r['Source ID']=='E01' and r['Page range']=='2' for r in multi)
print('PASS separate visual and reference notes on the same source. No cross-assignment to the second target.')
large=table('all-references')
assert [r['Finding'] for r in large if not r['Referenced ID']]==['Reference check incomplete']
hits=[r for r in large if r['Referenced ID']]
assert [r['Referenced ID'] for r in hits]==['EV'+str(i) for i in range(100000,104096)]
assert [r['Decision note'] for r in hits]==['']*4095+['Final target in the review set']
assert all(r['Source ID']=='E01' and r['Status']=='Open' and r['Page range']=='2–12' for r in hits)
assert table('empty')==[]
print('PASS all 4,096 report targets and final private note, overflow flag and header-only CSV with no findings.')
formula=table('formula-review')
guarded='\u200b＝SUM(1,2), "quoted"\nІнша сума £36 <img src=x onerror=alert(1)>'
other='\n+review, “quoted”\nTwo lines'
a,b=[next(r for r in formula if r['Source ID']==i and r['Decision note']) for i in ('E01','E02')]
assert a['Title']=="'＝SUM(2,3) \"synthetic\" £"
assert a['Decision note']=="'"+guarded and b['Decision note']=="'"+other
assert a['Status']=='Manually checked' and b['Status']=='Open'
assert a['Page range']=='3' and b['Page range']=='2'
assert any(r['Finding']=='Identical file' and r['Referenced ID']=='E01' for r in formula)
for row in table('formula-index'):
    assert guarded not in str(row) and other not in str(row)
check(out/'many.pdf',out/'many-index.csv',None)
refs=[r for r in table('many') if r['Finding']=='Unrecognised reference']
assert len(refs)==70 and all(r['Status']=='Open' and r['Page range']=='3' for r in refs)
assert [r['Referenced ID'] for r in refs]==['EV'+str(i) for i in range(100,170)]
assert [r['Decision note'] for r in refs if r['Decision note']]==["'@SUM(1,2)\nPrivate target marker"]
assert refs[-1]['Decision note'] and 'Private target marker' not in (out/'many-index.csv').read_text(encoding='utf-8-sig')
assert all('Private target marker' not in str(r) for r in table('many-matched'))
print('PASS report CSV title and note guards, quotes, Unicode, line breaks, identical-file target and all 70 distinct missing reference IDs.')

