#!/usr/bin/env python3
"""Erzeugt textfreie Low-Poly-Vogeltafeln aus ARTEN in index.html."""
from __future__ import annotations
import argparse, ast, colorsys, re, unicodedata
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import Delaunay, QhullError

ROOT=Path(__file__).resolve().parents[1]
SIZE=(540,675)
OUT=ROOT/"assets"/"plates"
LIMIT=250*1024
PREVIEW=("Kohlmeise","Blaumeise","Rotkehlchen","Eisvogel")
HABITATS={"garden":("#C89347","#C96E3B","#7E9680","#E5C27D","#526E59"),"wood":("#1F3A2E","#3B5B4A","#6F8773","#A9A77A","#D1B77C"),"water":("#1D5A63","#2D6E9E","#4E8FCB","#A6C6C5","#D7C58F"),"field":("#D8BC74","#9C7448","#6E8457","#E9D9A7","#52624A")}
SPECIES={"Kohlmeise":("#252A28","#EDE9D8","#E0B92F","#39443C","#151918"),"Blaumeise":("#2875B8","#F2EBD4","#EBCB36","#4E8FBF","#274C73"),"Rotkehlchen":("#C75C32","#E9D9BD","#8B725A","#B94E2F","#56483B"),"Eisvogel":("#087D91","#E58B43","#E9C07A","#12627B","#B64E2E"),"Stieglitz":("#C43D32","#E9D9BD","#D9B52F","#262B2A","#A83B30"),"Buntspecht":("#C93431","#F1EBDD","#292D2B","#F4F0E4","#242827"),"Pirol":("#E7C322","#F2EBD4","#292D2B","#D8B51D","#242827"),"Eichelhäher":("#397EA6","#E8DCC4","#A66D43","#7D523A","#292C2B")}
TEMPLATES={"song":([(105,260),(125,205),(190,178),(260,198),(300,245),(278,315),(220,350),(145,330)],(250,185,305,245)),"slender":([(115,260),(145,215),(205,200),(280,220),(310,260),(275,310),(205,330),(140,315)],(265,205,315,250)),"climber":([(135,275),(145,205),(195,165),(250,195),(270,260),(245,330),(180,345),(135,315)],(230,165,280,220)),"kingfisher":([(105,270),(120,205),(190,175),(260,195),(290,250),(265,320),(195,345),(125,320)],(245,180,300,235)),"wader":([(130,270),(150,220),(205,195),(265,210),(295,260),(270,315),(205,335),(145,320)],(255,190,305,245)),"water":([(90,270),(115,220),(190,190),(275,210),(315,260),(285,320),(205,345),(125,320)],(260,190,320,245)),"raptor":([(75,270),(110,205),(190,165),(285,190),(330,250),(290,320),(205,350),(110,325)],(275,165,335,225)),"owl":([(115,285),(115,210),(145,165),(205,150),(265,170),(295,230),(285,305),(220,355),(145,340)],(245,145,310,220)),"swift":([(55,250),(120,205),(195,190),(275,210),(345,255),(285,285),(205,300),(120,285)],(265,195,315,245)),"longtail":([(110,270),(130,215),(195,185),(260,205),(290,250),(270,315),(205,340),(135,320)],(250,185,300,240))}

def load_species():
 html=(ROOT/"index.html").read_text(encoding="utf-8")
 js=(ROOT/"album.js").read_text(encoding="utf-8")
 palette_match=re.search(r"const\\s+federfarben\\s*=\\s*(\\{.*?\\});",js,re.S)
 if not palette_match: raise ValueError("federfarben in album.js nicht gefunden")
 species_colors=ast.literal_eval(palette_match.group(1))
 m=re.search(r"const\s+ARTEN\s*=\s*(\[.*?\]);",html,re.S)
 if not m: raise ValueError("ARTEN-Array in index.html nicht gefunden")
 rows=ast.literal_eval(m.group(1))
 blocks=re.findall(r"ARTEN\.push\(\.\.\.\x60(.*?)\x60\.split\('\\n'\)\.map\(z=>z\.split\('\|'\)\)\);",html,re.S)
 for block in blocks: rows.extend(line.split("|") for line in block.splitlines() if line.strip())
 if len(rows)!=104: raise ValueError(f"Erwartet 104 Arten, gefunden {len(rows)}")
 if any(len(row)!=8 for row in rows): raise ValueError("ARTEN-Datensatz hat nicht 8 Felder")
 return rows, species_colors

def habitat(text):
 s=text.lower()
 if any(k in s for k in ("bach","teich","see","ufer","gewässer","schilf","wasser","küste","moor")): return HABITATS["water"]
 if any(k in s for k in ("wald","baum","gehölz","nadel","eiche")): return HABITATS["wood"]
 if any(k in s for k in ("wiese","feld","offen","acker","brach","heide","weide")): return HABITATS["field"]
 return HABITATS["garden"]

def kind(name,taxon,marks):
 t=taxon.lower(); m=marks.lower()
 if any(x in t for x in ("strix","tyto","asio")): return "owl"
 if any(x in t for x in ("ardea","egretta","scolopax","cinclus")): return "wader"
 if any(x in t for x in ("anas","anser","branta","alopochen","gallinula","fulica","podiceps")): return "water"
 if any(x in t for x in ("accipiter","buteo","falco","milvus")): return "raptor"
 if any(x in t for x in ("apus","hirundo","delichon")): return "swift"
 if any(x in t for x in ("dryocopus","dendroc","dryobates","picus","jynx","sitta","certhia")): return "climber"
 if name=="Eisvogel": return "kingfisher"
 if name in ("Schwanzmeise","Elster","Bachstelze","Fasan","Rotmilan"): return "longtail"
 if any(x in m for x in ("schlank","zierlich","fein")): return "slender"
 return "song"

def rgb(c): return tuple(bytes.fromhex(c.lstrip("#")))
def shade(c,delta):
 h,l,s=colorsys.rgb_to_hls(*(v/255 for v in rgb(c)))
 return tuple(round(v*255) for v in colorsys.hls_to_rgb(h,max(.12,min(.88,l+delta)),s))
def polygon(points):
 mask=Image.new("L",SIZE,0); ImageDraw.Draw(mask).polygon(points,fill=255); return mask
def scale(points): return [(round(x*1.35),round(y*1.35)) for x,y in points]

def facets(image,mask,base,seed,count):
 rng=np.random.default_rng(seed); a=np.asarray(mask); ys,xs=np.where(a>0)
 if len(xs)<10: return
 ids=rng.choice(len(xs),min(count,len(xs)),replace=False)
 pts=[(0,0),(SIZE[0],0),(SIZE[0],SIZE[1]),(0,SIZE[1])]+[(int(xs[i]),int(ys[i])) for i in ids]
 try: tris=Delaunay(np.asarray(pts)).simplices
 except QhullError: image.paste(rgb(base),mask=mask); return
 layer=Image.new("RGB",SIZE); d=ImageDraw.Draw(layer)
 palette=[shade(base,float(x)) for x in rng.uniform(-.17,.18,12)]
 for tri in tris:
  poly=[pts[int(i)] for i in tri]; cx=sum(p[0] for p in poly)//3; cy=sum(p[1] for p in poly)//3
  if 0<=cx<SIZE[0] and 0<=cy<SIZE[1] and a[cy,cx]: d.polygon(poly,fill=palette[int(rng.integers(12))])
 image.paste(layer,(0,0),mask)

def background(colors,seed):
 rng=np.random.default_rng(seed); w,h=SIZE; im=Image.new("RGB",SIZE,colors[0]); d=ImageDraw.Draw(im)
 for y in range(-60,h+90,92):
  off=int(rng.integers(-30,30)); d.polygon([(0,y+off),(w,y-35+off),(w,y+5+off),(0,y+75+off)],fill=colors[(y//92)%2+1])
 for x in range(-80,w+80,118): d.polygon([(x,0),(x+34,0),(x+190,h),(x+145,h)],fill=colors[3],outline=colors[4])
 for row in range(5):
  for col in range(4):
   x=70+col*145+(row%2)*55; y=90+row*125
   d.polygon([(x,y-28),(x+26,y),(x,y+28),(x-26,y)],fill=colors[(row+col)%5])
 for side in (0,w):
  for i in range(5):
   x=side+(1 if side==0 else -1)*(22+i*13); y=int(rng.integers(160,h-90))
   d.line((x,y,x+(75 if side==0 else -75),y-115),fill=colors[4],width=5)
   d.ellipse((x+(32 if side==0 else -52),y-92,x+(78 if side==0 else -6),y-62),fill=colors[3])
 return im

def bird_masks(typ):
 body,headbox=TEMPLATES[typ]; bm=polygon(scale(body)); d=ImageDraw.Draw(bm)
 x1,y1,x2,y2=headbox; d.ellipse((int(x1*1.35),int(y1*1.35),int(x2*1.35),int(y2*1.35)),fill=255)
 tail=([(145,280),(20,375),(115,325),(75,415),(180,330)] if typ in ("longtail","swift") else [(145,280),(55,355),(115,325),(180,310)])
 d.polygon(scale(tail),fill=255)
 if typ=="owl": d.polygon(scale([(120,180),(105,105),(165,155),(230,150),(295,95),(280,190)]),fill=255)
 wing=polygon(scale([(140,260),(180,205),(250,210),(290,255),(255,315),(190,330)]))
 chest=polygon(scale([(190,265),(255,250),(278,300),(250,350),(190,335)]))
 head=polygon(scale([(240,180),(270,155),(310,180),(300,235),(255,240)]))
 return bm,wing,chest,head

def details(im,typ,palette,marks,name):
 d=ImageDraw.Draw(im); p=lambda x,y:(int(x*1.35),int(y*1.35))
 bill=([(300,198),(390,212),(300,222)] if typ=="kingfisher" else ([(296,190),(355,210),(296,218),(310,207)] if typ=="raptor" else [(298,198),(340,212),(298,220)]))
 d.polygon([p(*v) for v in bill],fill=palette[4])
 d.ellipse((*p(277,178),*p(288,189)),fill="#FFF6DE"); d.ellipse((*p(281,181),*p(286,187)),fill="#202322")
 text=(name+" "+marks).lower()
 if any(k in text for k in ("weiß","weiss","wange")): d.ellipse((*p(257,196),*p(282,220)),fill="#F1EBDD")
 if any(k in text for k in ("schwarz","kappe","scheitel","maske")): d.polygon([p(244,178),p(258,151),p(294,162),p(304,190),p(275,183)],fill=palette[4])
 if any(k in text for k in ("orange","rot","rost")): d.polygon([p(208,260),p(266,245),p(278,305),p(245,333),p(205,312)],fill=palette[0])
 if typ=="owl":
  for x in (257,286):
   d.ellipse((*p(x-16,190),*p(x+13,229)),outline=palette[1],width=5); d.ellipse((*p(x-5,202),*p(x+5,213)),fill="#211F1B")
 if typ in ("wader","water","raptor"):
  y=450 if typ=="wader" else 385
  for x in (205,250):
   d.line([p(x,315),p(x+3,y)],fill="#4B4033",width=5); d.line([p(x+3,y),p(x-8,y+7)],fill="#4B4033",width=4); d.line([p(x+3,y),p(x+14,y+5)],fill="#4B4033",width=4)
 else:
  d.line([p(180,320),p(180,360)],fill="#554533",width=5); d.line([p(180,360),p(160,370)],fill="#554533",width=4); d.line([p(180,360),p(198,370)],fill="#554533",width=4)

def render(row,species_colors):
 name,taxon,_,_,marks,habitat_text,_,_=row
 seed=sum((i+1)*ord(c) for i,c in enumerate(name)); bg=habitat(habitat_text); im=background(bg,seed); typ=kind(name,taxon,marks)
 existing=species_colors.get(name)\n colors=SPECIES.get(name,((existing[0],existing[1],existing[2],existing[3],existing[5]) if existing else (bg[3],bg[4],bg[2],bg[1],bg[0]))); masks=bird_masks(typ)
 for i,(m,c) in enumerate(zip(masks,colors[:4])): facets(im,m,c,seed+i*37,145 if i==0 else 70)
 details(im,typ,colors,marks,name)
 d=ImageDraw.Draw(im); d.rectangle((12,12,527,662),outline=bg[3],width=5); d.rectangle((23,23,516,651),outline=bg[4],width=2)
 return im.resize((1080,1350),Image.Resampling.LANCZOS)

def slug(name):
 return re.sub(r"[^a-z0-9]+","-",unicodedata.normalize("NFKD",name).encode("ascii","ignore").decode().lower()).strip("-")
def save(im,path):
 for n in (160,112,80):
  im.quantize(colors=n,method=Image.Quantize.MEDIANCUT).save(path,format="PNG",optimize=True)
  if path.stat().st_size<LIMIT: return path.stat().st_size
 raise RuntimeError(f"{path.name} überschreitet 250 KB")

def main():
 ap=argparse.ArgumentParser(description=__doc__); g=ap.add_mutually_exclusive_group(required=True)
 g.add_argument("--preview",action="store_true"); g.add_argument("--all",action="store_true")
 ap.add_argument("--names",nargs="*"); args=ap.parse_args(); rows,species_colors=load_species(); lookup={r[0]:r for r in rows}
 names=args.names or PREVIEW
 if args.preview:
  missing=[n for n in names if n not in lookup]
  if missing: raise SystemExit("Unbekannte Arten: "+", ".join(missing))
  selected=[lookup[n] for n in names]
 else: selected=rows
 OUT.mkdir(parents=True,exist_ok=True)
 for i,row in enumerate(selected,1):
  path=OUT/(slug(row[0])+".png"); size=save(render(row,species_colors),path)
  print(f"{i:03d}/{len(selected):03d} {row[0]} {size/1024:.1f} KB")
 print(f"Fertig: {len(selected)} Tafeln, 1080 x 1350 px, textfrei.")
if __name__=="__main__": main()
