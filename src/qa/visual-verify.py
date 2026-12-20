"""Use Poppler independently of the browser's PDF.js preview and pdf-lib writer."""
from pathlib import Path
from pypdf import PdfReader
import subprocess
from PIL import Image
import numpy as np
qa=Path(__file__).resolve().parent
out=qa/'audit-results'
def render(file,tag,limit=None):
    args=['pdftoppm','-png','-scale-to','800']
    if limit:args.extend(['-l',str(limit)])
    subprocess.run([*args,str(file),str(out/tag)],check=True,capture_output=True)
    return [np.asarray(Image.open(f).convert('RGB')) for f in sorted(out.glob(tag+'-*.png'),key=lambda s:int(s.stem.split('-')[-1]))]
edges=PdfReader(qa/'edges-out.pdf',strict=True)
assert not edges.get_fields()
assert '/OpenAction' not in edges.trailer['/Root']
for page in edges.pages:
    for ref in page['/Annots']:
        a=ref.get_object()
        assert '/A' not in a and '/Dest' in a
form=render(qa/'edges-out.pdf','form',2)[1]
assert (form[150:161,80:215,0]<120).sum()>120, 'No visible field value'
assert (form[214:227,72:83,0]<120).sum()>7, 'Checkbox appears empty'
print('PASS linked PDF outputs have only local destinations. Rendered form field and checkbox contain visible ink.')
src=out/'export-browser.pdf'
assert 'Заява' in PdfReader(src).outline[1].title
pages=render(src,'colour')
assert len(pages)==13
for n,img in enumerate(pages[1:],1):
    h,w,_=img.shape
    assert w>h
    if n==10: # greyscale
        assert img[:h//3,:w//3].min()<135
        continue
    r,g,b=img[:,:,0],img[:,:,1],img[:,:,2]
    assert ((r>170)&(g<90)&(b<85))[:h//3,:w//3].sum()>80,n
    assert ((b>120)&(g<150)&(r<120))[2*h//3:,:w//3].sum()>80,n
    assert ((g>110)&(r<110)&(b<140))[:h//3,2*w//3:].sum()>80,n
print('PASS offline Unicode bookmark and registration marks for all eight EXIF orientations, CMYK, grey, RGB and PNG')
for name,folder,n in [('sample',qa,11),('demo',qa,12),('scans',out,7)]:
    images=render(folder/(name+'.pdf'),name+'-render')
    assert len(images)==n
    for i,a in enumerate(images,1):
        h,w,_=a.shape
        assert (a[int(h*.958):int(h*.985),int(w*.77):int(w*.96),0]<165).sum()>30,('footer area',name,i)
        assert (a[:int(h*.90),:,0]<165).sum()>80,('unexpected blank',name,i)
    print('PASS',name,n,'pages rendered with visible content and footer marks')
