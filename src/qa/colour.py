from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

root = Path(__file__).parent/'audit-results'
root.mkdir(exist_ok=True)
canvas = Image.new('RGB',(750, 540), (242,244,248))
font = ImageFont.load_default(34)
draw = ImageDraw.Draw(canvas)
draw.text((65,95),'Top edge',fill=(40,47,88),font=font)
draw.text((65,375),'Bottom edge',fill=(40,47,88),font=font)
for x,y,c in [(0,0,(230,18,20)),(690,0,(28,180,66)),(0,480,(45,82,202)),(690,480,(240,156,20))]:
    draw.rectangle([x,y,x+59,y+59],fill=c)
for orient,transpose in enumerate([None, 0,3,1,5,2,6,4],1):
    # Store the inverse transform. The displayed content should look uniform.
    exif=Image.Exif()
    exif[274]=orient
    rotated = canvas.transpose(transpose) if transpose is not None else canvas.copy()
    rotated.save(root/f'export-rotate{orient}.jpg',quality=97,exif=exif)
canvas.convert('CMYK').save(root/'export-cmyk.jpg',quality=97)
canvas.convert('L').save(root/'export-grey.jpg',quality=97)
canvas.save(root/'export-rgb.jpg',quality=97)
canvas.save(root/'export-png.png')
