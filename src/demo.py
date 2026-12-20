"""Generate fictional source documents for the local bundle demo.

Dependencies: Python 3.11+, ReportLab, pypdf and Poppler. No network calls.
"""
from __future__ import annotations

from base64 import b64encode
from datetime import datetime, timezone
import json
import os
from pathlib import Path
from shutil import copyfile
import subprocess

from pypdf import PdfReader
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.pdfbase.pdfmetrics import stringWidth

BASE = Path(__file__).parent
OUT = BASE / 'fixtures'
OUT.mkdir(exist_ok=True)
W, H = A4
EDGE = 46
RIGHT = W-EDGE
INK = '#0A2246'
BODY = '#253C59'
SECONDARY = '#516685'
BLUE = '#175AFF'
CYAN = '#00ADFA'
HAIRLINE = '#D7E1EE'
WHITE = '#FFFFFF'
PANEL = '#F0F5FF'
REG = 'Helvetica'
BOLD = 'Helvetica-Bold'

docs = [
    ('Broadband promotion','2025-01-14','Northline Fibre offer advertising £29 a month for the full 18-month term.'),
    ('Order confirmation','2025-01-22','Confirmation of order NF-324681, the agreed discount and the activation date.'),
    ('March bill','2025-03-01','Monthly statement showing a charge of £36 for March.'),
    ('Customer correspondence','2025-03-02','Alex Ellis queries the March bill. Northline replies on 4 March.'),
    ('Payment screenshot','2025-03-07','Transaction details showing a £36 Direct Debit to Northline Fibre.'),
    ('Formal complaint','2025-03-10','Complaint about the £7 overcharge and schedule of supporting documents.'),
    ('Company response','2025-03-17','Northline offers a £7 credit and requests a copy of the offer.'),
    ('March bill','2025-03-01','Second copy of the monthly statement supplied with the correspondence.'),
]


def start(number):
    global c
    issued = '2025-03-18' if number==7 else docs[number-1][1]
    os.environ['SOURCE_DATE_EPOCH'] = str(int(datetime.fromisoformat(issued).replace(tzinfo=timezone.utc).timestamp()))
    c = Canvas(str(OUT/f'E{number:02d}.pdf'), pagesize=A4, pageCompression=1, invariant=1)
    c.setAuthor('Fictional example')
    c.setTitle(docs[number-1][0])
    c.setCreator('Northline Fibre | Fictional example')
    c.setSubject('Ellis v Northline Fibre')


def text(x, y, s, size=12, color=INK, font=REG, track=0, anchor='left'):
    width = stringWidth(s, font, size) + (len(s)-1)*track
    if anchor == 'right':
        x -= width
    elif anchor == 'centre':
        x -= width/2
    assert x >= -0.1 and x+width <= W+0.1, (s,x,x+width)
    c.saveState()
    t = c.beginText(x,H-y)
    t.setFillColor(HexColor(color))
    t.setFont(font,size)
    t.setCharSpace(track)
    t.textOut(s)
    c.drawText(t)
    c.restoreState()
    return width+x


def box(x,y,w,h,color,r=0):
    c.setFillColor(HexColor(color))
    c.roundRect(x,H-y-h,w,h,r,fill=1,stroke=0)


def line(x1,y1,x2,y2,color=HAIRLINE,width=1):
    c.setStrokeColor(HexColor(color))
    c.setLineWidth(width)
    c.line(x1,H-y1,x2,H-y2)


def disc(x,y,r,color):
    c.setFillColor(HexColor(color))
    c.circle(x,H-y,r,stroke=0,fill=1)


def polygon(points,color):
    c.setFillColor(HexColor(color))
    path=c.beginPath()
    path.moveTo(points[0][0],H-points[0][1])
    for x,y in points[1:]:
        path.lineTo(x,H-y)
    path.close()
    c.drawPath(path,stroke=0,fill=1)


def logo(x,y,scale=1):
    def section(coords, color):
        polygon([(x+u*scale,y+v*scale) for u,v in coords],color)
    section([(0,26),(8,0),(17,0),(9,26)],INK)
    section([(8,0),(17,0),(28,26),(19,26)],BLUE)
    section([(19,26),(27,0),(36,0),(28,26)],INK)
    text(x+42*scale,y+23*scale,'northline',28*scale,INK,BOLD,-1.2*scale)


def footer(left, right='Fictional example'):
    line(EDGE,H-56,RIGHT,H-56)
    text(EDGE,H-33,left,9,SECONDARY)
    text(RIGHT,H-33,right,9,SECONDARY,anchor='right')


def blend(a,b,t):
    c1=HexColor(a)
    c2=HexColor(b)
    return '#'+''.join(f'{round(255*(u*(1-t)+v*t)):02x}' for u,v in zip(c1.rgb(),c2.rgb()))


def waves():
    def strand(coords,color,weight,dots=()):
        c.setStrokeColor(HexColor(color))
        c.setLineWidth(weight)
        path=c.beginPath()
        path.moveTo(coords[0][0],H-coords[0][1])
        for i in range(1,len(coords),3):
            a,b,d = coords[i:i+3]
            path.curveTo(a[0],H-a[1],b[0],H-b[1],d[0],H-d[1])
        c.drawPath(path,fill=0,stroke=1)
        for part,t,r in dots:
            a,b,d,e=coords[part*3:part*3+4]
            x,y=[a[i]*(1-t)**3+3*b[i]*t*(1-t)**2+3*d[i]*t**2*(1-t)+e[i]*t**3 for i in (0,1)]
            disc(x,y,r,color)
    for i in range(18):
        t=i/17
        coords=[(-5,440+t*93),(160,625-t*194),(261,319+t*115),(400,417+t*10),
                (485,477-60*t),(502,505-t*80),(600,430-168*t)]
        strand(coords,blend('#ADC9FE','#62DFFF',t),.8)
    for i in range(30):
        t=i/29
        coords=[(-5,383+99*t),(73+130*t,497-67*t),(156,635-65*t),(340+30*t,440-47*t),
                (420+25*t,355-50*t),(475+6*t,243+t*155),(600,291+167*t)]
        strand(coords, blend('#1473FF','#0E30CB',t) if t<.52 else blend('#1445E6','#00D2FF',(t-.52)/.48),1.75)
    for i in range(20):
        t=i/19
        coords=[(-5,459+75*t),(130,548-100*t),(229,547+20*t),(361,410+22*t),
                (421,347+23*t),(502,313+255*t),(600,407+117*t)]
        strand(coords, blend('#5FD9FF','#004DF6',t),1.08)
    dots = [
        ([(-5,399),(101,543),(252,590),(380,358),(447,239),(534,299),(600,351)],'#2157FF',[(1,.37,4.4),(0,.7,2.5)]),
        ([(-5,517),(136,602),(271,398),(368,368),(475,335),(478,533),(600,507)],'#4CD4FB',[(0,.23,4.4),(1,.83,3)]),
        ([(-5,437),(95,411),(179,631),(355,465),(470,357),(530,425),(600,480)],'#164DFF',[(0,.17,3.8),(0,.9,3.8)]),
        ([(-5,493),(85,532),(247,546),(352,396),(428,287),(444,201),(600,277)],'#52C9FF',[(1,.52,3.4),(0,.31,2)]),
    ]
    for coords,color,points in dots:
        strand(coords,color,.9,points)
    for x,y,r,color in [(265,417,2,BLUE),(563,247,3.2,BLUE),(405,289,2.1,CYAN),(519,478,1.9,CYAN),
                        (411,431,2.8,BLUE),(305,534,2,CYAN),(142,433,2,CYAN),(73,554,2,BLUE)]:
        disc(x,y,r,color)


def flyer():
    start(1)
    logo(EDGE,42)
    text(RIGHT,52,'HOME BROADBAND',10,INK,BOLD,1.35,'right')
    text(RIGHT,69,'Date: 14 January 2025',10,SECONDARY,anchor='right')
    text(EDGE-2,168,'Full fibre.',64,INK,BOLD,-2.8)
    text(EDGE-2,234,'One fixed price.',64,INK,BOLD,-2.8)
    text(EDGE,281,'500 Mbps home broadband',19,BODY,REG,-.35)
    end=text(EDGE-1,358,'£29',68,BLUE,BOLD,-3)
    text(end+10,333,'a month',18,INK,BOLD,-.3)
    text(end+10,355,'for 18 months',17,BODY,REG,-.25)
    waves()
    for x,title,caption in [(EDGE,'No price rises','Across your entire term'),
                             (EDGE+180,'Free set-up','No activation fee'),
                             (EDGE+341,'Wi-Fi 6 router','Included with your plan')]:
        disc(x+11,599,11,BLUE)
        line(x+6,598,x+10,602,WHITE,2)
        line(x+9,602,x+16,595,WHITE,2)
        text(x,633,title,16,INK,BOLD,-.35)
        text(x,651,caption,11.5,BODY)
    box(EDGE,680,RIGHT-EDGE,53,INK,8)
    text(EDGE+19,713,'Check your postcode',16,WHITE,BOLD,-.3)
    text(RIGHT-57,712,'northline.example/fibre',14,WHITE,REG,-.1,'right')
    line(RIGHT-40,706,RIGHT-22,706,WHITE,1.8)
    line(RIGHT-29,699,RIGHT-22,706,WHITE,1.8)
    line(RIGHT-29,713,RIGHT-22,706,WHITE,1.8)
    text(EDGE,756,'Available to new residential customers in selected areas ordering by 31 January 2025. Minimum term 18 months.',10,SECONDARY)
    text(EDGE,770,'£29 a month including VAT during the minimum term, then £36 a month. Average download speed 500 Mbps.',10,SECONDARY)
    footer('Northline Fibre   /   Winter offer 2025')
    c.save()


def body(y, s, x=EDGE, limit=RIGHT, size=12, leading=18, color=BODY, font=REG):
    current=''
    for word in s.split():
        candidate=(current+' '+word).strip()
        if current and stringWidth(candidate,font,size) > limit-x:
            text(x,y,current,size,color,font)
            y+=leading
            current=word
        else:
            current=candidate
    if current:
        text(x,y,current,size,color,font)
        y+=leading
    return y


def heading(date,dept,title,subtitle):
    logo(EDGE,42,.88)
    text(RIGHT,52,dept,10,INK,BOLD,1.1,'right')
    text(RIGHT,69,'Date: '+date,10,SECONDARY,anchor='right')
    line(EDGE,89,RIGHT,89)
    text(EDGE-1,146,title,32,INK,BOLD,-1)
    text(EDGE,174,subtitle,13,SECONDARY)


def pairs(y, rows, left=EDGE, right=RIGHT):
    for label,value in rows:
        text(left,y,label,12,SECONDARY)
        text(right,y,value,12,INK,BOLD,anchor='right')
        line(left,y+13,right,y+13)
        y+=41
    return y


def total(y,title,value):
    box(EDGE,y,RIGHT-EDGE,57,PANEL,5)
    text(EDGE+16,y+34,title,14,INK,BOLD)
    text(RIGHT-17,y+36,value,20,BLUE,BOLD,anchor='right')


def subhead(y,title):
    text(EDGE,y,title,17,INK,BOLD,-.35)


def order():
    start(2)
    heading('22 January 2025','ORDER CONFIRMATION','Your order is confirmed','Order NF-324681     /     Alex Ellis     /     Account 475 261')
    text(EDGE,230,'Hello Alex,',12,INK,BOLD)
    body(258,'Thanks for choosing Northline. Your new connection is due to go live on 1 February. Please keep this confirmation for your records.')
    subhead(338,'Your broadband plan')
    pairs(378,[('Package','Full Fibre 500'),('Service period','1 February 2025 to 31 July 2026'),
               ('Minimum term','18 months'),('Standard monthly price','£36.00'),
               ('Winter offer for 18 months','-£7.00')])
    total(569,'Monthly payment including VAT','£29.00')
    body(667,'Your monthly payment is fixed throughout the minimum term. If you keep your plan after 31 July 2026, the standard monthly price will apply.')
    body(727,'There is no activation charge. Your Wi-Fi 6 router is included.',size=11,color=SECONDARY)
    footer('Northline Fibre   /   Order NF-324681','Fictional example     /     1 of 2')
    c.showPage()
    heading('22 January 2025','ACTIVATION GUIDE','Getting connected','Order NF-324681     /     Full Fibre 500')
    steps = [
        ('Your equipment arrives','By 30 January 2025','We will send your Wi-Fi 6 router with a power adaptor and an Ethernet cable. Your dispatch email will include a tracking number.'),
        ('Your connection goes live','1 February 2025','Wait for your activation text. Connect your router to the fibre socket and switch it on. When the blue light stays on, use the details under the router to connect.'),
        ('Your first payment','7 February 2025','We will collect £29.00 by Direct Debit from your nominated account. You can download each monthly bill from your account.'),
    ]
    for i,(title,date,detail) in enumerate(steps):
        y=243+i*137
        disc(EDGE+16,y-6,16,BLUE)
        text(EDGE+16,y-1,str(i+1),14,WHITE,BOLD,anchor='centre')
        text(EDGE+57,y,title,16,INK,BOLD,-.3)
        text(EDGE+57,y+22,date,11.5,BLUE,BOLD)
        body(y+47,detail,x=EDGE+57,size=11.5)
    line(EDGE,639,RIGHT,639)
    subhead(682,'Need a hand?')
    body(709,'Email support@northline.example with your order number. Our activation team is available from 8 am to 8 pm, Monday to Saturday.')
    footer('Northline Fibre   /   Order NF-324681','Fictional example     /     2 of 2')
    c.save()


def bill():
    start(3)
    heading('1 March 2025','MONTHLY STATEMENT','Your March bill','Bill INV-250301-475     /     Alex Ellis     /     Account 475 261')
    box(EDGE,216,RIGHT-EDGE,95,INK,8)
    text(EDGE+19,250,'Amount due',14,WHITE,BOLD)
    text(EDGE+19,286,'Direct Debit on 7 March 2025',14,WHITE)
    text(RIGHT-19,279,'£36.00',38,WHITE,BOLD,-1.2,'right')
    subhead(364,'Previous balance')
    pairs(399,[('February bill','£29.00'),('Payment received on 7 February 2025','-£29.00'),('Balance brought forward','£0.00')])
    subhead(554,'Charges for 1 to 31 March 2025')
    pairs(591,[('Full Fibre 500','£36.00')])
    total(633,'Total due including VAT','£36.00')
    body(727,'Your payment will be collected automatically. Please contact billing@northline.example if you have any questions, quoting the bill number above.',size=11,color=SECONDARY)
    footer('Northline Fibre   /   Billing team')
    c.save()


def mail():
    start(4)
    for n,subject,sender,recipient,sent,initials,paragraphs in [
        (1,'March bill higher than agreed','Alex Ellis <alex.ellis@example.org>','billing@northline.example',
         '2 March 2025 at 09:24 GMT','AE',[
             'Hello,',
             'My March bill is showing £36. I signed up in January for the £29 fixed-price offer and my first payment was £29. Has the discount dropped off my account?',
             'The bill number is INV-250301-475 and the order number is NF-324681. I have attached both the March bill and my order confirmation.',
             'Please could you check the amount before the Direct Debit goes out on Friday? I would also like to know what I will be paying for the rest of the contract.',
             'Thanks,','Alex Ellis']),
        (2,'Re: March bill higher than agreed','Northline Billing <billing@northline.example>','alex.ellis@example.org',
         '4 March 2025 at 15:08 GMT','NB',[
             'Hello Alex,',
             'Thanks for your email. I can see a £7 credit against your first bill. The account currently shows a standard charge of £36 a month with no ongoing discount.',
             'I have passed your confirmation to our orders team for a check. The Direct Debit instruction has already been submitted and I cannot change the amount in time for Friday.',
             'If we find that you have been charged too much we can apply a credit to a future bill. Please quote query Q-15234 if you need to contact us again.',
             'Kind regards,','Taylor Reed | Northline Billing'])
    ]:
        text(EDGE,57,'Mail',19,INK,BOLD,-.6)
        text(RIGHT,56,'alex.ellis@example.org',11,SECONDARY,anchor='right')
        line(EDGE,77,RIGHT,77)
        text(EDGE,126,subject,23,INK,BOLD,-.65)
        disc(EDGE+20,180,20,PANEL)
        text(EDGE+20,185,initials,13,BLUE,BOLD,anchor='centre')
        text(EDGE+53,171,sender,12,INK,BOLD)
        text(EDGE+53,193,'To: '+recipient,11.5,SECONDARY)
        text(EDGE+53,212,('Date: ' if n==1 else 'Sent: ')+sent,11.5,SECONDARY)
        line(EDGE,240,RIGHT,240)
        y=284
        for p in paragraphs:
            y=body(y,p,size=13,leading=20)
            y+=14
        if n==1:
            line(EDGE,650,RIGHT,650)
            text(EDGE,680,'2 attachments',11,SECONDARY,BOLD)
            for i,label in enumerate(('March bill.pdf','Order confirmation.pdf')):
                x=EDGE+227*i
                box(x,699,208,38,'#F1F4F8',5)
                box(x+10,709,28,18,'#AE3342',3)
                text(x+24,721,'PDF',8,WHITE,BOLD,anchor='centre')
                text(x+47,722,label,11,BODY)
        else:
            text(EDGE,701,'Please include your query number when replying.',10,SECONDARY)
        footer('Message thread   /   March bill higher than agreed',f'Fictional example     /     {n} of 2')
        c.showPage()
    c.save()


def payment():
    """One completely invented banking screenshot, generated from vector artwork."""
    global c
    c = Canvas(str(OUT/'payment-art.pdf'),pagesize=(420,H),pageCompression=1,invariant=1)
    pine,green,grey='#073836','#007C67','#EAF3F0'
    box(0,0,420,H,'#F4F8F7')
    box(0,0,420,100,pine)
    text(27,26,'14:06',13,WHITE,BOLD)
    for i in range(4):
        box(329+4*i,24-i*2-3,2.5,3+i*2,WHITE,.5)
    text(354,25,'5G',10,WHITE,BOLD)
    box(376,16,20,10,WHITE,2)
    box(378,18,16,6,pine,1)
    box(379,19,11,4,WHITE,1)
    line(26,69,36,59,WHITE,2)
    line(26,69,36,79,WHITE,2)
    text(210,75,'Transaction details',18,WHITE,BOLD,-.3,'centre')
    disc(210,168,33,grey)
    line(196,163,223,163,green,2.5)
    line(217,156,224,163,green,2.5)
    line(217,170,224,163,green,2.5)
    line(197,176,224,176,green,2.5)
    line(196,176,203,169,green,2.5)
    line(196,176,203,183,green,2.5)
    text(210,241,'Northline Fibre',24,pine,BOLD,-.5,'centre')
    text(210,303,'-£36.00',44,pine,BOLD,-1.4,'centre')
    text(210,338,'7 March 2025',16,SECONDARY,anchor='centre')
    box(20,380,380,296,WHITE,15)
    for i,(key,value) in enumerate([('Status','Completed'),('Type','Direct Debit'),('From','Current account ••42'),
                                    ('Reference','475261'),('Category','Bills and utilities')]):
        y=415+i*59
        text(38,y,key,15,SECONDARY)
        text(382,y,value,15,green if i==0 else pine,BOLD,anchor='right')
        if i!=4:
            line(38,y+24,382,y+24,grey)
    box(20,705,380,53,pine,27)
    text(210,738,'Get help with this payment',16,WHITE,BOLD,-.2,'centre')
    text(210,800,'Fictional example',11,SECONDARY,anchor='centre')
    box(148,H-16,124,5,pine,3)
    c.save()
    subprocess.run(['pdftoppm','-png','-scale-to','1684','-singlefile',str(OUT/'payment-art.pdf'),str(OUT/'E05')],check=True)


def letterhead(page):
    text(EDGE,72,'Alex Ellis',25,INK,'Times-Bold')
    text(RIGHT,70,'alex.ellis@example.org',11,BODY,anchor='right')
    line(EDGE,94,RIGHT,94,INK)
    text(EDGE,132,'Customer Relations',12,BODY,BOLD)
    text(EDGE,151,'Northline Fibre',12,BODY)
    text(RIGHT,132,'Date: 10 March 2025',12,BODY,anchor='right')
    text(RIGHT,151,'Account 475 261',12,BODY,anchor='right')
    footer('Alex Ellis   /   Formal complaint',f'Fictional example     /     {page} of 2')


def complaint():
    start(6)
    letterhead(1)
    text(EDGE,217,'Formal complaint about my fixed monthly price',23,INK,'Times-Bold')
    text(EDGE,246,'Order NF-324681    |    Billing query Q-15234',11,SECONDARY)
    y=298
    for p in (
         'Dear Customer Relations team,',
         'I am writing to complain about the £36 charged for my March broadband service. I agreed to pay £29 per month for 18 months. The March payment is £7 more than I agreed.',
         'I chose Northline because your January leaflet promised a fixed price. Before ordering, I asked your sales adviser whether the offer applied to my address. The adviser confirmed it did. My order confirmation lists the winter discount for 18 months.',
         'Your billing team told me on 4 March that my account shows a credit on the first bill only. The full £36 left my bank account on 7 March. I have yet to hear from your orders team.',
         'Please return the £7 overpayment to my bank account. Please also correct the monthly amount to £29 until the end of July 2026 and confirm the change in writing before my April bill is issued.',
         'I have included a schedule of the documents I relied on. Please let me know if you need any further information.',
         'Yours faithfully,','Alex Ellis'):
        y=body(y,p,font='Times-Roman',size=13,leading=18.5)+12
    assert y < 784, y
    c.showPage()
    letterhead(2)
    text(EDGE,217,'Schedule of supporting documents',23,INK,'Times-Bold')
    body(253,'The following items relate to the advertised price, my order and the payment taken in March.',font='Times-Roman',size=13)
    box(EDGE,314,RIGHT-EDGE,35,'#EEF1F6')
    for x,s in [(EDGE+11,'Ref.'),(EDGE+63,'Document'),(EDGE+267,'What it shows')]:
        text(x,336,s,11,INK,BOLD)
    for i,(ref,label,details) in enumerate([
        ('E01','January leaflet','Advertised fixed monthly price'),
        ('E09','Sales email of 20 January','Eligibility for the offer'),
        ('E02','Order confirmation','Agreed term and price'),
        ('E03','March bill','£36 due for March'),
        ('E04','Email exchange with billing','Initial query and reply'),
        ('E05','Payment screenshot','£36 collected on 7 March')
    ]):
        y=379+i*45
        text(EDGE+11,y,ref,11.5,INK,BOLD)
        text(EDGE+63,y,label,11.5,BODY)
        text(EDGE+267,y,details,11.5,BODY)
        line(EDGE,y+15,RIGHT,y+15)
    text(EDGE,679,'Amount requested',13,INK,BOLD)
    text(EDGE,707,'£36.00 collected less £29.00 agreed = £7.00 to be returned.',13,BODY,'Times-Roman')
    c.save()


def response():
    start(7)
    heading('18 March 2025','CUSTOMER RELATIONS','Response to your complaint','Complaint CR-20317     /     Account 475 261')
    y=233
    for p in (
        'Dear Alex Ellis,',
        'Thank you for your letter of 10 March about your Full Fibre 500 plan. I am sorry that we did not resolve the discrepancy before your March payment was taken.',
        'Your order confirmation shows a discount of £7 a month for 18 months. Our billing system applied that discount to February only. I have asked our orders team to check the promotion code against the account.',
        'I can offer a £7 credit on your April bill while the team completes its review. I appreciate that you asked for a payment to your bank account. Please reply if you would prefer that to a bill credit.',
        'You mention an email from the sales adviser confirming that the offer applied to your address. I cannot find this in the documents available to me. Please forward a copy of the offer and the adviser’s email to complaints@northline.example, quoting CR-20317.',
        'I will keep your complaint open and write to you again by 28 March to confirm the monthly price for the rest of the term.',
        'Yours sincerely,'):
        y=body(y,p,size=12,leading=18)+14
    text(EDGE,y+4,'Jamie Bell',12,INK,BOLD)
    text(EDGE,y+24,'Customer Relations | Northline Fibre',11,SECONDARY)
    assert y < 730, y
    footer('Northline Fibre   /   Complaint CR-20317')
    c.save()


def package():
    copyfile(OUT/'E03.pdf',OUT/'E08.pdf')
    data={'name':'Ellis v Northline Fibre','docs':[]}
    names=['Broadband promotion','Order confirmation','March bill','Customer correspondence','Payment screenshot',
           'Formal complaint','Company response','March bill (copy)']
    for n,(title,date,description) in enumerate(docs,1):
        identifier=f'E{n:02d}'
        ext='.png' if n==5 else '.pdf'
        file=OUT/(identifier+ext)
        if n!=5:
            pdf=PdfReader(file)
            assert len(pdf.pages)==(2 if n in (2,4,6) else 1)
            print(identifier,title,len(pdf.pages),pdf.metadata.creation_date)
        data['docs'].append(dict(id=identifier,title=title,date=date,description=description,name=names[n-1]+ext,
                                 base64=b64encode(file.read_bytes()).decode('ascii')))
    (BASE/'demo.js').write_text('window.DEMO='+json.dumps(data,separators=(',',':'))+';\n',encoding='utf-8')


if __name__=='__main__':
    flyer()
    order()
    bill()
    mail()
    payment()
    complaint()
    response()
    package()
