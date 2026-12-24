from PIL import Image, ImageEnhance
import os,json
# Prepara las fotos de Poly Haven (CC0) para web/img/realista: color a 1024 y relieve a 512.
T=os.sys.argv[1]+'/'; O='web/img/realista/'; os.makedirs(O,exist_ok=True)
L={'medieval_blocks_03':.4,'medieval_blocks_05':.8,'castle_wall_slates':1,'old_stone_wall':1,'mossy_stone_wall':1,'castle_brick_07':1,'clay_roof_tiles_03':1,'roof_07':1,'grey_roof_tiles_02':1,'grey_roof_01':1,'rock_face_03':.35,'monastery_stone_floor':.8,'cobblestone_floor_08':1,'weathered_planks':1}
for k,sat in L.items():
    m=Image.open(T+k+'.d2.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS); m=ImageEnhance.Color(m).enhance(sat)
    a=sum(m.resize((1,1),Image.BOX).getpixel((0,0)))/3; t={'rock_face_03':135,'monastery_stone_floor':120,'medieval_blocks_03':125,'mossy_stone_wall':85,'grey_roof_01':75}.get(k)
    if t: m=ImageEnhance.Brightness(m).enhance(t/a)
    N=Image.open(T+k+'.n.jpg').convert('RGB').resize((512,512),Image.LANCZOS)
    if k=='weathered_planks':
        m=m.transpose(Image.ROTATE_90); r,g,b=N.transpose(Image.ROTATE_90).split(); N=Image.merge('RGB',(g.point(lambda v:255-v),r,b))
    m.save(O+k+'.webp',quality=68,method=6); N.save(O+k+'_n.webp',quality=80,method=6)
    c=m.resize((1,1),Image.BOX).getpixel((0,0)); d=json.load(open(T+'a.json'))[k]['dimensions'][0]/1000; print(k,d,'#%02x%02x%02x'%c,os.path.getsize(O+k+'.webp')//1024,os.path.getsize(O+k+'_n.webp')//1024)
