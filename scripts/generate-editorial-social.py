"""Generate a 1200x630 branded JPEG from reviewed editorial JSON; never overwrite."""
import sys,json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
data=json.loads(Path(sys.argv[1]).read_text())
kind=sys.argv[2]
assert kind in ('hangover','shitter')
year=int(data['year']);week=int(data['week'])
assert year==2026 and 1<=week<=18
if kind=='hangover':
    dest=Path(f'tuesday-hangover/assets/{year}-week-{week}-social.jpg')
    brand='THE TUESDAY HANGOVER';accent='#f1b75b';issue=f'WEEK {week}  /  RECAP & ROAST'
else:
    number=int(data['issue']);assert number>=5
    dest=Path(f'weekly-shitter/assets/issue-{number:02d}-social.jpg')
    brand='THE WEEKLY SHITTER';accent='#ed433f';issue=f'ISSUE {number:02d}  /  WEEK {week}'
assert not dest.exists(),f'Refuse to overwrite {dest}'
im=Image.new('RGB',(1200,630),'#101114');d=ImageDraw.Draw(im)
fontroot=Path('/usr/share/fonts/truetype/dejavu')
def font(size,bold=True):
    return ImageFont.truetype(str(fontroot/('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf')),size)
def wrap(text,f,width):
    lines=[];line=''
    for word in text.split():
        if d.textlength((line+' '+word).strip(),font=f)>width:
            if not line: return None
            lines.append(line);line=word
        else:line=(line+' '+word).strip()
    if line:lines.append(line)
    if any(d.textlength(x,font=f)>width for x in lines):return None
    return lines
d.rectangle((0,0,1200,12),fill=accent)
d.rectangle((48,48,1152,582),outline='#414039',width=2)
d.text((78,74),brand,font=font(36),fill=accent)
d.text((80,132),issue,font=font(22),fill='#c2beb5')
headline=(data['title']+' '+data.get('subtitle','')).strip()
for size in range(84,31,-2):
    f=font(size);lines=wrap(headline,f,1030)
    if lines and len(lines)*(size+10)<=255:break
else:raise ValueError('Headline exceeds cover space')
y=195
for line in lines:
    d.text((78,y),line,font=f,fill='#f7f3ea');y+=size+10
d.line((80,500,1120,500),fill='#414039',width=2)
d.text((80,525),'THE FELLAS NETWORK',font=font(24),fill=accent)
d.text((1120,525),str(year),font=font(24),fill='#c2beb5',anchor='ra')
dest.parent.mkdir(parents=True,exist_ok=True)
with dest.open('xb') as out:im.save(out,format='JPEG',quality=90,optimize=True)
assert dest.stat().st_size<500000
print(dest)
