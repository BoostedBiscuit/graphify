# usage: python3 -I tools/sheet.py out.png img1 img2 ... [--w 240] [--cols 5]
import sys
from PIL import Image
a = sys.argv[1:]; w = 240; cols = 5
if '--w' in a: i = a.index('--w'); w = int(a[i+1]); del a[i:i+2]
if '--cols' in a: i = a.index('--cols'); cols = int(a[i+1]); del a[i:i+2]
out, files = a[0], a[1:]
ims = [Image.open(f).convert('RGB') for f in files]
h = int(ims[0].height * w / ims[0].width)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * w + (cols - 1) * 4, rows * h + (rows - 1) * 4), 'white')
for k, im in enumerate(ims):
    sheet.paste(im.resize((w, h), Image.LANCZOS), ((k % cols) * (w + 4), (k // cols) * (h + 4)))
sheet.save(out)
