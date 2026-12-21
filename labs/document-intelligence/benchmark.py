import json, io
from PIL import Image, ImageDraw, ImageFont
from engine import read_image

def invoice(i):
    base=12000+i*100
    total=base+1200+(500 if i%3==1 else 0)
    text=[f'INVOICE {234500+i}',f'SUBTOTAL {base//100}.00','TAX 12.00',f'TOTAL {total//100}.00']
    if i%3==2:
        text.pop(2)
    im=Image.new('L',(720,310),255)
    draw=ImageDraw.Draw(im)
    font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',38+2*(i%4))
    for n,line in enumerate(text):
        draw.text((32,20+65*n),line,font=font,fill=0)
    buf=io.BytesIO()
    im.save(buf,format='PNG')
    return buf.getvalue(),text

if __name__=='__main__':
    records=[]
    for i in range(30):
        data,truth=invoice(i)
        r=read_image(data)
        r.update(expected='review' if i%3 else 'matched',truth=truth)
        records.append(r)
    summary=dict(count=len(records),exact=sum(r['truth']==r['lines'] for r in records),
                 matched=sum(r['route']=='matched' for r in records),
                 missed=sum(r['route']=='matched' and (r['expected']=='review' or r['truth']!=r['lines']) for r in records))
    print(summary)
    print(records[:3])
    with open('report.json','w') as f:
        json.dump(dict(summary=summary,records=records),f,indent=2)
    assert not summary['missed'] and summary['matched']>=5
