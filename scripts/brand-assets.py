"""Rebuild Beelieve's approved B/bee monogram as SVG, PNG and Android vector."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json

ROOT=Path(__file__).resolve().parents[1]
GOLD='#E9B541'; INK='#292D29'; CREAM='#FFF9ED'
# One geometry source for web, notification and Android assets.
PATHS=[
 (GOLD,[('M',202,220),('C',198,135,160,61,106,75),('C',50,90,50,157,110,182),('C',144,196,176,205,202,220),('Z',)]),
 (GOLD,[('M',194,232),('C',132,190,72,205,58,243),('C',42,291,134,285,194,232),('Z',)]),
 (INK,[('M',220,118),('L',310,118),('C',397,118,427,190,365,228),('C',442,257,432,386,339,402),('L',166,402),('L',166,342),('C',166,283,188,256,212,230),('C',231,201,229,155,220,118),('Z',)]),
 (None,[('M',268,161),('L',309,161),('C',354,161,362,205,308,215),('L',257,215),('Z',)]),
 (GOLD,[('M',233,277),('C',269,250,350,248,373,293),('L',224,293),('C',225,287,228,281,233,277),('Z',)]),
 (GOLD,[('M',214,327),('L',375,327),('C',365,353,348,361,317,361),('L',214,361),('Z',)]),
]
def d(commands):return ' '.join(c[0]+' '.join(str(n) for n in c[1:]) for c in commands)
def points(commands):
 pts=[];current=(0,0)
 for c in commands:
  if c[0] in ('M','L'): current=c[1:];pts.append(current)
  elif c[0]=='C':
   a=current;b=c[1:3];cc=c[3:5];end=c[5:7]
   for i in range(1,65):
    t=i/64;u=1-t
    pts.append(tuple(u**3*a[k]+3*u*u*t*b[k]+3*u*t*t*cc[k]+t**3*end[k] for k in (0,1)))
   current=end
 return pts
def mark(size=1024,dark=False):
 im=Image.new('RGBA',(size,size))
 for fill,commands in PATHS:
  pts=[(round(x*size/512),round(y*size/512)) for x,y in points(commands)]
  mask=Image.new('L',im.size);ImageDraw.Draw(mask).polygon(pts,fill=255)
  im.paste((CREAM if dark and fill==INK else fill) or (0,0,0,0),(0,0,size,size),mask)
 return im
def svg(content,w,h):return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="Beelieve">{content}</svg>'
# Counter uses an SVG mask, so the logo works on every background.
cut=d(PATHS[3][1]);symbol='<defs><mask id="bee-counter"><rect width="512" height="512" fill="white"/><path d="'+cut+'" fill="black"/></mask></defs><g mask="url(#bee-counter)">'+''.join(f'<path fill="{fill}" d="{d(commands)}"/>' for fill,commands in PATHS if fill)+'</g>'
(ROOT/'elume-icon.svg').write_text(svg(symbol,512,512),encoding='utf-8')
for name,w,h,transform,text in [
 ('horizontal',1024,220,'translate(-4 -9) scale(.46)','<text x="230" y="150" fill="#292D29" font-family="Segoe UI,Arial,sans-serif" font-size="144" font-weight="700" letter-spacing="-6">beelieve</text>'),
 ('vertical',840,500,'translate(215 -20) scale(.8)','<text x="420" y="445" text-anchor="middle" fill="#292D29" font-family="Segoe UI,Arial,sans-serif" font-size="140" font-weight="700" letter-spacing="-6">beelieve</text>')]:
 (ROOT/f'elume-logo-{name}.svg').write_text(svg(f'<g transform="{transform}">{symbol}</g>'+text,w,h),encoding='utf-8')
im=mark(2048)
im.resize((512,512),Image.Resampling.LANCZOS).save(ROOT/'elume-icon.png')
font=ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf',144)
h=Image.new('RGBA',(1024,220));h.alpha_composite(im.resize((236,236),Image.Resampling.LANCZOS),(-4,-9));ImageDraw.Draw(h).text((230,-1),'beelieve',font=font,fill=INK);h.save(ROOT/'elume-logo-horizontal.png')
v=Image.new('RGBA',(840,500));v.alpha_composite(im.resize((410,410),Image.Resampling.LANCZOS),(215,-20));draw=ImageDraw.Draw(v);font=ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf',140);draw.text((420,320),'beelieve',font=font,fill=INK,anchor='mt');v.save(ROOT/'elume-logo-vertical.png');v.save(ROOT/'android-src/beelieve_wordmark.png')
# Even-odd hole is native, so monochrome launcher icons retain the counter.
native=''.join(f'<path android:fillColor="{fill}" android:fillType="evenOdd" android:pathData="{d(commands)+(chr(32)+cut if fill==INK else chr(32))}"/>' for fill,commands in PATHS if fill)
vector='<?xml version="1.0" encoding="utf-8"?><vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="512" android:viewportHeight="512"><group android:scaleX="0.78" android:scaleY="0.78" android:translateX="56.32" android:translateY="56.32">'+native+'</group></vector>'
(ROOT/'android-src/beelieve_mark.xml').write_text(vector,encoding='utf-8')
sizes={'mdpi':48,'hdpi':72,'xhdpi':96,'xxhdpi':144,'xxxhdpi':192}
for density,size in sizes.items():
 folder=ROOT/f'android-src/brand/mipmap-{density}';folder.mkdir(parents=True,exist_ok=True)
 for suffix in ('','_round','_foreground'):
  n=size*9//4 if suffix=='_foreground' else size
  base=Image.new('RGBA',(n,n),CREAM if suffix!='_foreground' else (0,0,0,0))
  symbolsize=round(n*.78) if suffix=='_foreground' else n
  base.alpha_composite(im.resize((symbolsize,symbolsize),Image.Resampling.LANCZOS),((n-symbolsize)//2,(n-symbolsize)//2));base.save(folder/f'ic_launcher{suffix}.png')
print('Monograma Beelieve: SVG, PNG, splash e ícones Android gerados.')
for name in ('icon','logo-horizontal','logo-vertical'):
 source=ROOT/f'elume-{name}.svg'
 (ROOT/f'elume-{name}-dark.svg').write_text(source.read_text(encoding='utf-8').replace(INK,CREAM),encoding='utf-8')
night=ROOT/'android-src/brand/drawable-night';night.mkdir(parents=True,exist_ok=True)
v=Image.new('RGBA',(840,500));v.alpha_composite(mark(2048,True).resize((410,410),Image.Resampling.LANCZOS),(215,-20));ImageDraw.Draw(v).text((420,320),'beelieve',font=ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf',140),fill=CREAM,anchor='mt');v.save(night/'beelieve_wordmark.png')
(night/'elume_mark.xml').write_text(vector.replace(INK,CREAM),encoding='utf-8')
values=ROOT/'android-src/brand/values-night';values.mkdir(parents=True,exist_ok=True)
(values/'ic_launcher_background.xml').write_text('<resources><color name="ic_launcher_background">#171c18</color></resources>',encoding='utf-8')
