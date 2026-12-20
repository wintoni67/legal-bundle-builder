"""Independent Folio PDF regressions. Run through pdf-regression.cjs."""
from pathlib import Path
from io import BytesIO
from hashlib import sha256
from sys import argv
import csv
import subprocess
from PIL import Image, ImageDraw
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ArrayObject, DecodedStreamObject, NameObject, NumberObject, RectangleObject
from reportlab.pdfgen.canvas import Canvas

directory = Path(argv[2])


def fixture(variant):
    buf = BytesIO()
    c = Canvas(buf, invariant=True, pagesize=(360, 480), pageCompression=0)
    c.setFont('Helvetica', 20)
    c.drawString(35, 217, 'Fictional record ' + str(variant))
    c.setFillColorRGB(.96, .04, .06)
    c.rect(18, 417, 30, 30, fill=True, stroke=False)
    c.setFillColorRGB(.02, .21, .93)
    c.rect(302, 32, 32, 32, fill=True, stroke=False)
    if variant == 7:
        c.acroForm.textfield(name='staff', x=30, y=100, width=240, height=34, value='TEST CASE')
    c.showPage()
    c.save()
    reader = PdfReader(buf)
    writer = PdfWriter()
    page = writer.add_page(reader.pages[0])
    content = page.get_contents().get_data()
    if variant == 1:
        # Some image editors have a truncated stack. Readers cope by discarding
        # the leftover saves at the end of the original page.
        content = b'q\nq\n' + content + b'0.01 0 0 0.01 0 0 cm\n'
    elif variant == 2:
        content = content.rstrip() + b'\n% no final line break'
    elif variant == 3:
        # An unfinished drawing path should not be stroked by the footer.
        content += b'22 35 318 365 re\n'
    elif variant == 4:
        page.mediabox = RectangleObject([-20, -16, 380, 504])
        page.cropbox = RectangleObject([5, 8, 355, 474])
        page[NameObject('/Rotate')] = NumberObject(-90)
    elif variant == 5:
        # Non-zero origin and a large UserUnit on rotated pages.
        page.mediabox = RectangleObject([-10, -5, 367, 482])
        page[NameObject('/Rotate')] = NumberObject(450)
        page[NameObject('/UserUnit')] = NumberObject(2)
    elif variant == 6:
        writer.add_blank_page(width=778, height=135)
    elif variant == 9:
        page.mediabox = RectangleObject([1, 5, 349, 470])
    elif variant == 10:
        # A non-final line whose endpoints would paint into the footer.
        content += b'25 -30 m 265 -30 l\n'
    stream = DecodedStreamObject()
    stream.set_data(content)
    ref = writer._add_object(stream.flate_encode())
    if variant == 8:
        # The last fill and text use a graphics state from the first stream.
        first = DecodedStreamObject()
        first.set_data(b'q\nq\n')
        page[NameObject('/Contents')] = ArrayObject([writer._add_object(first), ref])
    else:
        page[NameObject('/Contents')] = ref
    name = f'{variant:02d} Case.pdf'
    if variant == 11:
        name = '11 ' + 'W' * 107 + '.pdf'
    writer.write(directory / name)


def images():
    for n in range(12, 16):
        img = Image.new('RGB', (320, 480), 'white')
        d = ImageDraw.Draw(img)
        d.rectangle((15, 32, 45, 62), fill='#F4070A')
        d.rectangle((278, 418, 308, 448), fill='#0534EA')
        if n == 12:
            exif = img.getexif()
            exif[274] = 6
            img.save(directory/'12 Photo.jpg', exif=exif.tobytes(), quality=96)
        elif n == 13:
            img.convert('CMYK').save(directory/'13 Scan.jpg', quality=95)
        elif n == 14:
            img.save(directory/'14 Scan.png', interlace=True)
        elif n == 15:
            img.save(directory/'15 Photo.jpg', quality=95, progressive=True)


def check(path):
    pdf = PdfReader(path / 'export.pdf', strict=True)
    with (path/'export.csv').open(encoding='utf-8-sig', newline='') as s:
        csvrows = list(csv.DictReader(s))
    assert len(pdf.pages) == 18 and len(csvrows) == 15
    pages = {p.indirect_reference.idnum: i for i, p in enumerate(pdf.pages, 1)}
    dest = lambda a: pages[a.get_object()['/Dest'][0].idnum]
    links = [[dest(a) for a in p['/Annots']] for p in pdf.pages]
    assert links[0] == [3,4,5,6,7,8,10,11,12,13,14,15,16,17]
    assert links[1] == [18]
    assert links[2:] == [[1]]*15 + [[2]]
    assert [pdf.get_destination_page_number(x)+1 for x in pdf.outline] == [1] + links[0] + links[1]
    start = 3
    for i, row in enumerate(csvrows, 1):
        original = path / row['Original filename']
        assert sha256(original.read_bytes()).hexdigest() == row['SHA-256']
        assert row['Evidence ID'] == f'E{i:02d}'
        assert int(row['Start page']) == start
        start += 2 if i == 6 else 1
        assert int(row['End page']) == start - 1
    sizes = []
    def title_size(text, cm, tm, font, size):
        if 'WWWW' in text:
            sizes.append(size)
    assert 'W'*107 in ''.join(pdf.pages[0].extract_text(visitor_text=title_size).split())
    assert sizes and min(sizes) >= 6.5, 'Excessively small contents title'
    subprocess.run(['pdftoppm', '-scale-to', '850', '-png', str(path/'export.pdf'), str(path/'sheet')], check=True)
    failures = []
    for num, page in enumerate(pdf.pages, 1):
        text = ' '.join(page.extract_text().split())
        sheet = Image.open(path / f'sheet-{num:02d}.png').convert('RGB')
        w,h = sheet.size
        variant = num - (2 if num <= 8 else 3)
        if num >= 3:
            assert f'E{variant:02d}' in text
        if f'Page {num} of 18' not in text:
            failures.append(f'Missing extracted footer, sheet {num}')
        # A valid text object alone is insufficient proof that the footer is visible.
        scale = w / float(page.mediabox.width)
        footer = sheet.crop((w-112*scale, h-31*scale, w-28*scale, h-11*scale)).convert('L')
        if sum(n < 132 for n in footer.get_flattened_data()) < 24:
            failures.append(f'Invisible page number, sheet {num}')
        if num in (1, 2):
            continue
        if num == 9:
            assert sheet.crop((0,0,w,h-65)).convert('L').getextrema()[0] == 255
            continue
        if variant <= 11 and variant != 7:
            assert f'Fictional record {variant}' in text
        # Spot-check coloured registration marks in every rotated orientation.
        red, blue = ((.09,.10), (.91,.90))
        if variant == 4:
            red, blue = ((.10,.91), (.90,.09))
        elif variant in (5, 12):
            red, blue = ((.90,.09), (.10,.91))
        # White margins vary depending on fit. Search in the correct quadrant.
        for (x,y), channel in ((red,0),(blue,2)):
            xx,yy = (0 if x < .5 else w//2), (0 if y < .5 else h//2)
            quadrant = sheet.crop((xx, yy, xx+w//2, yy+h//2)).resize((90,90))
            if not any(pixel[channel]>160 and pixel[1]<110 and pixel[2-channel]<100 for pixel in quadrant.get_flattened_data()):
                failures.append(f'Missing registration mark {channel} on sheet {num}')
        if variant == 3:
            # An unfinished path must stay invisible in the assembled document.
            # The area below the title is empty, except for the far right blue mark.
            if sheet.crop((0, h-240, w//2, h-65)).convert('L').getextrema()[0]<250:
                failures.append('Unpainted source path acquired a stroke on sheet 5')
    if failures:
        raise AssertionError(failures)
    print('PASS 15 inputs, 2 contents pages, 18 rendered footers, CSV hashes, links, orientation, blank page, long title, artwork integrity')


if argv[1] == 'generate':
    directory.mkdir(parents=True, exist_ok=True)
    for i in range(1, 12):
        fixture(i)
    images()
    for width in (65535, 65536):
        Image.new('RGB',(width,16),'red').save(directory / f'wide-{width}.png')
    Image.new('RGB',(16,65535),'blue').save(directory / 'tall.png')
elif argv[1] == 'wide':
    doc = PdfReader(directory / 'extremes.pdf', strict=True)
    assert len(doc.pages) == 38  # 2 contents + 16 input + 18 re-imported + 2 images
    for p, size in zip(doc.pages[-2:], [(65535,16), (16,65535)]):
        data = list(p['/Resources']['/XObject'].values())[0].get_object()
        assert (data['/Width'], data['/Height']) == size
    print('PASS image dimensions preserved through export at the 65,535-pixel side limit')
else:
    check(directory)
