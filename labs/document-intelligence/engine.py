import csv, io, re, subprocess
from PIL import Image
from decimal import Decimal

def read_image(data):
    im = Image.open(io.BytesIO(data), formats=['PNG','JPEG'])
    if im.width * im.height > 4000000:
        raise ValueError('Oversize')
    buf = io.BytesIO()
    im.convert('L').save(buf, format='PNG')
    raw = subprocess.run(['tesseract','stdin','stdout','-l','eng','--psm','6','tsv'],
                         input=buf.getvalue(), capture_output=True, check=True, timeout=15)
    lines, scores = {}, []
    for w in csv.DictReader(io.StringIO(raw.stdout.decode()), delimiter='\t', quoting=csv.QUOTE_NONE):
        if w['level']=='5' and w['text']:
            key = tuple(w[k] for k in ('block_num','par_num','line_num'))
            lines.setdefault(key, []).append(w['text'])
            scores.append(float(w['conf']))
    return evaluate([' '.join(row) for row in lines.values()], round(min(scores, default=0), 2))

def evaluate(lines, confidence):
    fields, flags = {}, []
    for line in lines:
        match = re.fullmatch(r'(SUBTOTAL|TAX|TOTAL) ([0-9]{1,8}[.,][0-9]{2})',line)
        if match:
            name, value = match.groups()
            value = int(Decimal(value.replace(',','.'))*100)
        elif re.fullmatch(r'INVOICE [0-9]{6}',line):
            name, value = line.split()
        else:
            flags.append('format')
            continue
        if name in fields:
            flags.append('ambiguous')
        fields[name] = value
    if len(fields)!=4:
        flags.append('missing')
    elif fields['SUBTOTAL']+fields['TAX']!=fields['TOTAL']:
        flags.append('arithmetic')
    if confidence<75:
        flags.append('confidence')
    return dict(lines=lines, fields=fields, confidence=confidence,
                flags=sorted(set(flags)), route='review' if flags else 'matched')
