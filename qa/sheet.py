from before import root,sys
from PIL import Image, ImageOps, ImageDraw
d=root/'local-proof'
names=sorted(d.glob(sys.argv[1]+'*.jpg'))
w=int(sys.argv[2]);h=round(w*.64)
cols=min(3,len(names))
out=Image.new('RGB',(w*cols,(h+23)*((len(names)+cols-1)//cols)),'#dddddd')
for i,p in enumerate(names):
 im=Image.open(p);im.thumbnail((w-3,h-3));x=i%cols*w;y=i//cols*(h+23)
 out.paste(im,(x,y+19));ImageDraw.Draw(out).text((x+3,y+2),p.stem,fill='black')
out.save(d/'proof.png')
