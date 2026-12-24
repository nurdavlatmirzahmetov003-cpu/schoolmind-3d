from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
r=Path(__file__).resolve().parents[1];out=r/'output/pdf';out.mkdir(parents=True,exist_ok=True)
pdfmetrics.registerFont(TTFont('Segoe','C:/Windows/Fonts/segoeui.ttf'))
p=out/'Informatika-Quest-5.1-10-QR-Cards.pdf';c=canvas.Canvas(str(p),pagesize=A4);w,h=A4
c.setTitle('Informatika Quest 5.1 - 10 sample student QR cards')
for page in range(5):
 c.setFillColorRGB(.14,.36,.52);c.setFont('Segoe',13);c.drawString(28,h-28,'Informatika Quest 5.1 - 10 үлгі студент')
 for pos in range(2):
  i=page*2+pos+1;y=h-65-(pos+1)*360
  c.drawImage(str(r/f'delivery/Quest-10-Student-QR/{i:02d}-student-card.png'),28,y,width=w-56,height=(w-56)*.68,mask='auto')
 c.setFont('Segoe',9);c.setFillColorRGB(.4,.54,.63);c.drawString(28,20,'Үлгі аккаунттар. QR сканерлеу арқылы осы кабинетке кіруге болады.');c.drawRightString(w-28,20,f'{page+1} / 5');c.showPage()
c.save();print(p)
