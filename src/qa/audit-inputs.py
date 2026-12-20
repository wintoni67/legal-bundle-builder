"""Additional standalone synthetic cases for browser and file integrity checks."""
from pathlib import Path
from io import BytesIO
from PIL import Image,ImageDraw
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.utils import ImageReader
import hashlib,json,struct
folder=Path(__file__).resolve().parent
base=folder/'audit-data'
base.mkdir(exist_ok=True)
im=Image.new('RGB',(500,750),'white')
p=ImageDraw.Draw(im)
p.rectangle((10,10,490,740),outline='#11325c',width=5)
p.text((25,60),'STATEMENT   |   SYNTHETIC',fill='#11325c',font_size=25)
p.text((25,116),'Date: 2 June 2025',fill='#222222',font_size=21)
p.text((25,165),'Missing item: E43',fill='#222222',font_size=21)
im.save(base/'2025-06-02.png')
im.save(base/'2025-06-02.jpg')
for fmt,n in [('png',12),('jpg',2)]:
    data=(base/('2025-06-02.'+fmt)).read_bytes()
    (base/('truncated.'+fmt)).write_bytes(data[:-n])
for name in ['scan','mixed','text','sparse']:
    path=base/(name+' 2025-06-02.pdf')
    c=Canvas(str(path),pagesize=(500,750),invariant=True)
    if name!='scan':
        c.setFont('Helvetica',14)
        c.drawString(29,645,'Date: 2 June 2025')
        c.drawString(29,590,'Arrears notice, synthetic recording')
        c.showPage()
    if name!='text':
        c.drawImage(ImageReader(im),0,0,500,750)
        if name=='sparse':
            c.drawString(29,10,'2')
        c.showPage()
    c.save()
data=(base/'text 2025-06-02.pdf').read_bytes()
(base/'truncated.pdf').write_bytes(data[:data.rfind(b'%%EOF')])
# Valid but above the documented 40MP intake limit. Solid colour compresses well.
Image.new('1',(8001,5000),1).save(base/'oversize.png')
# Real 2,001-page synthetic input and a file with a very long name.
c=Canvas(str(base/'over-pages.pdf'),invariant=True)
for i in range(2001):
    c.drawString(15,100,f'Over-limit page {i+1}')
    c.showPage()
c.save()
# A 1.0 project for migration, independently serialised.
items=[];contents=[]
for i,f in enumerate(['text 2025-06-02.pdf','2025-06-02.png'],start=1):
    src=(base/f).read_bytes()
    items.append(dict(id='E0'+str(i),title='Record '+str(i),date='2025-06-02',name=f,
                      description='Legacy entry',sha=hashlib.sha256(src).hexdigest(),length=len(src)))
    contents.append(src)
meta=dict(format='Folio 1',name='Legacy synthetic project',next=3,items=items)
hdr=json.dumps(meta,separators=(',',':')).encode()
(base/'legacy.folio').write_bytes(struct.pack('>I',len(hdr))+hdr+b''.join(contents))
print('Synthetic inputs generated',len(list(base.iterdir())))
