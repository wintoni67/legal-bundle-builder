"""Build wholly synthetic, deterministic documents used in the browser tests."""
from datetime import date, timedelta
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import json
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, letter, landscape
from reportlab.pdfgen.canvas import Canvas
from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject, NameObject
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
BATCH = ROOT / 'batch'
EDGES = ROOT / 'edges'
for folder in (BATCH, EDGES):
    folder.mkdir(parents=True, exist_ok=True)

navy, body = '#182e48', '#324056'
corners = ('#e31a20', '#00b537', '#1444e0', '#ff8605')
manifest = []


def pdf_page(c, doc, sheet, shape, turn, crop, variant):
    sw, sh = shape
    c.setPageSize(shape)
    c.saveState()
    x0, y0, x1, y1 = crop
    w, h = x1 - x0, y1 - y0
    c.translate(x0, y0)
    if turn == 90:
        c.transform(0, 1, -1, 0, w, 0)
        w, h = h, w
    elif turn == 180:
        c.transform(-1, 0, 0, -1, w, h)
    elif turn == 270:
        c.transform(0, -1, 1, 0, 0, h)
        w, h = h, w
    if variant == 'crop':
        c.setFillColor(HexColor('#ff00fc'))
        c.rect(-35, -40, 26, h + 65, fill=1, stroke=0)
        c.rect(-35, h + 17, w + 62, 20, fill=1, stroke=0)
    for colour, (x, y) in zip(corners, ((9, h-30), (w-30, h-30), (9, 9), (w-30, 9))):
        c.setFillColor(HexColor(colour))
        c.rect(x, y, 21, 21, fill=1, stroke=0)
    def draw(x, y, text, size=11, bold=False, colour=body, right=False):
        c.setFillColor(HexColor(colour))
        c.setFont('Helvetica-Bold' if bold else 'Helvetica', size)
        (c.drawRightString if right else c.drawString)(x, h-y, text)

    marker = f'REC-{doc:02d}-{sheet:02d}'
    day = date(2024, 3, 4) + timedelta(days=(doc-1)*5 + sheet - 1)
    draw(44, 55, 'MOORSGATE SERVICES', 11, True, navy)
    draw(w-44, 55, marker, 11, True, navy, right=True)
    draw(44, 100, 'Meter readings and service charges', 20, True, navy)
    draw(44, 127, day.strftime('Date: %d %B %Y'))
    draw(w-44, 127, f'Service area {doc:02d}  /  Daily return {sheet}', right=True)
    draw(44, 162, 'Values from automatic readings at 30-minute intervals. All amounts include VAT.', 10)
    c.setFillColor(HexColor(navy))
    c.rect(44, h-211, w-88, 26, fill=1, stroke=0)
    xx = [54, w*.32, w*.58, w*.78]
    for x, name in zip(xx, ('Time (UTC)', 'Reading (m³)', 'Rate (£/m³)', 'Charge (£)')):
        draw(x, 202, name, 10, True, '#ffffff')
    total = 0
    for i in range(int((h-315)/22)):
        value = 0.005 * (1 + (doc + sheet*2 + i) % 28)
        total += value * 2.60
        yy = 228 + 22*i
        if i % 2 == 0:
            c.setFillColor(HexColor('#eff3f8'))
            c.rect(44,h-yy-5,w-88,22,fill=1,stroke=0)
        for x, text in zip(xx, (f'{6+i//2:02d}:{(i%2)*30:02d}', f'{value:.3f}', '2.60', f'{value * 2.60:.2f}')):
            draw(x, yy, text, 10)
    draw(44, h-68, 'Total for readings shown', 12, True, navy)
    draw(w-44, h-68, f'£{total:.2f}', 12, True, navy, right=True)
    draw(44, h-21, 'Synthetic fixture  /  No personal data', 8)
    c.restoreState()
    c.showPage()
    return marker


def add_record(path, pages):
    manifest.append(dict(filename=path.name, digest=sha256(path.read_bytes()).hexdigest(), pages=pages))


def pdf(doc):
    path = BATCH / f'{doc:02d} Meter return.pdf'
    raw = BytesIO()
    c = Canvas(raw, pagesize=A4, invariant=True, pageCompression=1)
    c.setTitle(f'Meter readings, service area {doc}')
    c.setAuthor('Moorsgate Services (fictional)')
    records = []
    for sheet in range(1, 6):
        variant = ({2:'landscape', 3:'rotate90', 4:'rotate180',5:'rotate270',6:'crop',7:'blank',8:'letter',9:'rotate-crop'}.get(doc)
            if sheet == 2 else None) or 'standard'
        turn = {'rotate90':90, 'rotate180':180, 'rotate270':270, 'rotate-crop':90}.get(variant, 0)
        shape = (landscape(A4) if turn in (90,270) or variant == 'landscape' else
            letter if variant == 'letter' else A4)
        crop = (40, 54, shape[0]-33, shape[1]-69) if 'crop' in variant else (0,0,*shape)
        marker = pdf_page(c, doc, sheet, shape, turn, crop, variant)
        records.append(dict(marker=marker if variant != 'blank' else '', variant=variant,
                            turn=turn, crop=crop))
    c.save()
    src, out = PdfReader(raw), PdfWriter()
    for i,p in enumerate(src.pages):
        rec = records[i]
        if rec['variant'] == 'blank':
            out.add_blank_page(width=float(A4[0]), height=float(A4[1]))
            continue
        if 'crop' in rec['variant']:
            p.cropbox = RectangleObject(rec['crop'])
        if rec['turn']:
            p.rotate(rec['turn'])
        out.add_page(p)
    out.add_metadata({'/Title': f'Meter readings, service area {doc}', '/Author':'Moorsgate Services (fictional)'})
    out.write(path)
    add_record(path, records)
    return path


def image_fixture(filename, alpha=False):
    path = BATCH / filename
    w, h = 1280, 880
    bitmap = (Image.new('RGBA', (w,h), (255,255,255,0)) if alpha
              else Image.new('RGB', (w,h), '#ffffff'))
    d = ImageDraw.Draw(bitmap)
    for colour,(x,y) in zip(corners, ((18,18), (w-66,18), (18,h-66),(w-66,h-66))):
        d.rectangle((x,y,x+48,y+48), fill=colour)
    d.text((105,100), 'MOORSGATE  /  Meter display' if alpha else 'MOORSGATE  /  Confirmation',
           font=ImageFont.load_default(46), fill=navy)
    d.text((105,192), 'Synthetic test image', font=ImageFont.load_default(30), fill=body)
    d.rounded_rectangle((102, 290, w-102, 536), radius=10, fill='#e1ecf2')
    d.text((142,337), '000928.746 m3' if alpha else 'Receipt 052496', font=ImageFont.load_default(117), fill=navy)
    d.text((105,628), 'Captured at 14:35 UTC', font=ImageFont.load_default(36), fill=body)
    bitmap.save(path, quality=92)
    add_record(path, [dict(variant='png' if alpha else 'jpg', marker='')])


def additional(first):
    (EDGES / 'malformed.pdf').write_bytes(b'%PDF-1.4\nBroken fixture\n%%EOF')
    (EDGES / 'damaged.png').write_bytes(b'\x89PNG\r\n\x1a\nUnavailable')
    (EDGES / 'empty.pdf').write_bytes(b'')
    (EDGES / 'renamed duplicate.pdf').write_bytes(first.read_bytes())
    writer = PdfWriter()
    writer.add_page(PdfReader(first).pages[0])
    writer.encrypt('fixture-only-password')
    writer.write(EDGES / 'encrypted.pdf')
    c = Canvas(str(EDGES / 'acknowledgement.pdf'), pagesize=A4, invariant=True)
    c.setTitle('Acknowledgement (fictional)')
    c.setFont('Helvetica-Bold',20)
    c.drawString(55,770,'Service department acknowledgement')
    c.setFont('Helvetica',12)
    c.drawString(55, 710, 'Reference entered by service team')
    c.acroForm.textfield(name='ticket', x=55, y=652,width=290,height=34,
                         value='SYNTHETIC-TICKET-1042', fontSize=14)
    c.acroForm.checkbox(name='accepted', x=55,y=594,size=20, checked=True)
    c.drawString(85, 599, 'Readings accepted')
    c.textAnnotation('Synthetic note for QA', Rect=(58,522,80,545))
    c.drawString(85, 525, 'Request was reviewed manually.')
    c.showPage()
    c.save()
    c = Canvas(str(EDGES / 'external-link.pdf'), pagesize=A4, invariant=True)
    c.drawString(48, 761, 'Service desk (synthetic test link)')
    c.linkURL('https://synthetic.invalid/example', (48,759,320,778), thickness=0)
    c.showPage()
    c.save()


if __name__ == '__main__':
    all_pdfs = [pdf(doc) for doc in range(1,36)]
    image_fixture('36 Service receipt.jpg')
    image_fixture('37 Meter reading.png', alpha=True)
    additional(all_pdfs[0])
    (ROOT / 'manifest.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
    print(f'{len(manifest)} valid files, {sum(len(d["pages"]) for d in manifest)} pages.')
    print('Combined file size:',sum((BATCH/item['filename']).stat().st_size for item in manifest))
