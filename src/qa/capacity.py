"""Generate compact 4-sheet records and check an actual 2,036-page download."""
from pathlib import Path
from sys import argv
from reportlab.pdfgen.canvas import Canvas
from pypdf import PdfReader
from hashlib import sha256
import csv,json,struct,re
out=Path(__file__).resolve().parent/'capacity-results'
folder=out/'inputs'
folder.mkdir(parents=True,exist_ok=True)
if argv[1]=='generate':
    for n in range(501):
        name=f'{n:03} record.pdf' if n else '000 '+'x'*105+' tail.pdf'
        c=Canvas(str(folder/name),invariant=True,pagesize=(595,842))
        for j in range(1,5):
            if j==3:
                c.setPageSize((842,595))
            c.drawString(50,475,'Date: 3 February 2025')
            c.drawString(50,415,f'Fictional ledger {n:03}/{j}')
            c.showPage()
        c.save()
    print('CAPACITY compact source bytes',sum(f.stat().st_size for f in sorted(folder.iterdir())[:500]))
else:
    expected=sorted(folder.iterdir())[:500]
    pdf=PdfReader(out/'limit.pdf',strict=True)
    assert len(pdf.pages)==2036
    assert len(pdf.outline)==501
    with (out/'limit.csv').open('r',encoding='utf-8-sig',newline='') as f:
        rows=list(csv.DictReader(f))
    assert len(rows)==500
    pages={p.indirect_reference.idnum:i for i,p in enumerate(pdf.pages,1)}
    dests=[]
    for i,p in enumerate(pdf.pages,1):
        txt=re.sub(r'\s+',' ',p.extract_text()).strip()
        assert txt.endswith(f'Page {i} of 2036'),(i,txt[-80:])
        links=[pages[a.get_object()['/Dest'][0].idnum] for a in p['/Annots']]
        if i<=36:
            dests.extend(links)
        else:
            doc,offset=divmod(i-37,4)
            assert f'Fictional ledger {doc:03}/{offset+1}' in txt,i
            assert f'E{doc+1:02}' in txt
            assert links==[1+doc//14]
    assert dests==list(range(37,2037,4))
    assert [pdf.get_destination_page_number(o)+1 for o in pdf.outline]==[1]+dests
    # Check for visible marks separately from text extraction. Render in small
    # groups so the stress test does not need to retain 2,036 bitmaps.
    import subprocess
    from io import BytesIO
    import numpy as np
    for start in range(1,2037,80):
        end=min(start+79,2036)
        cmd=['pdftoppm','-gray','-scale-to','420','-f',str(start),'-l',str(end),str(out/'limit.pdf')]
        stream=BytesIO(subprocess.run(cmd,check=True,capture_output=True).stdout)
        for sheet in range(start,end+1):
            assert stream.readline().strip()==b'P5'
            w,h=map(int,stream.readline().split())
            assert stream.readline().strip()==b'255'
            image=np.frombuffer(stream.read(w*h),dtype=np.uint8).reshape(h,w)
            body=image[:int(h*.90),:]
            footer=image[int(h*.958):int(h*.985),int(w*.75):int(w*.96)]
            assert (body<215).sum()>50, ('blank body',sheet)
            assert (footer<215).sum()>15, ('blank footer',sheet)
        assert not stream.read(1)
    print('PASS all 501 bookmark destinations and visible body and footer marks on 2,036 low-resolution renders')
    raw=(out/'limit.folio').read_bytes()
    length=struct.unpack('>I',raw[:4])[0]
    hdr=raw[4:4+length]
    pos=4+length
    assert sha256(hdr).digest()==raw[pos:pos+32]
    pos+=32
    meta=json.loads(hdr)
    assert len(meta['items'])==500 and meta['format']=='Folio 1.2'
    for i,(path,row,item) in enumerate(zip(expected,rows,meta['items'])):
        start=37+4*i
        assert row['Evidence ID']==item['id']==f'E{i+1:02}'
        assert row['Original filename']==item['name']==path.name
        assert int(row['Start page'])==start and int(row['End page'])==start+3
        assert row['Title']==item['title']==path.stem[:110].strip()
        source=path.read_bytes()
        assert row['SHA-256']==item['sha']==sha256(source).hexdigest()
        assert source==raw[pos:pos+len(source)]
        pos+=len(source)
    assert pos==len(raw)
    print('PASS 500 original files and hashes, 500 CSV ranges, 36 contents pages, 501 bookmarks counted, 2,000 source markers, 2,036 printed footer strings, all destinations and return links')
