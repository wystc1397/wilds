"""Build Lan's interchangeable parts. Coordinates are joint-local, Y up."""
from math import sin, cos, pi, exp, sqrt
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector as V

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
verts, faces, colors, uv = [], [], [], []
tau = 2*pi


def vertex(p, tint, shade=1, tex=(0, 0)):
    x, y, z = p
    verts.append((x, -z, y))
    colors.append(tuple(min(1, shade*((tint >> n & 255)/255)**2.2) for n in (16, 8, 0)) + (1,))
    uv.append(tex)


def loft(start, n):
    for j in range(start, len(verts)-n, n):
        for i in range(n):
            a, b = j+i, j+(i+1)%n
            faces.append((a, b, b+n, a+n))
    faces.extend([tuple(range(start, start+n)), tuple(range(len(verts)-n, len(verts)))])


def finish(name, offset=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges)
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = name != 'Coffer'
    if name == 'Visage':
        layer = mesh.uv_layers.new()
        for loop in mesh.loops:
            layer.data[loop.index].uv = uv[loop.vertex_index]
    attr = mesh.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='POINT')
    for i, c in enumerate(colors):
        attr.data[i].color = c
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = offset
    for buf in (verts, colors, faces, uv):
        buf.clear()


def ball(p, radii, color, n=12):
    start = len(verts)
    for j in range(n//2+1):
        b = (j/(n//2)-.5)*3.12
        for i in range(n):
            a = tau*i/n
            vertex([v+r*k for v,r,k in zip(p,radii,(cos(b)*sin(a),sin(b),cos(b)*cos(a)))], color)
    loft(start,n)


def strand(color, points, width, depth=1, n=8, taper=True, steps=4):
    # Catmull-Rom spine, parallel-transported elliptical cross sections.
    pts = list(map(V, points))
    path = [pts[0], *pts, pts[-1]]
    curve = []
    for j in range(len(pts)-1):
        a,b,c,d = path[j:j+4]
        for i in range(steps):
            t = i/steps
            curve.append(b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))))
    curve.append(pts[-1])
    start = len(verts)
    axis = V((0,0,1))
    for i,p in enumerate(curve):
        tangent = (curve[min(i+1,len(curve)-1)]-curve[max(0,i-1)]).normalized()
        if abs(tangent.dot(axis)) > .999:
            axis = V((1,0,0))
        u = tangent.cross(axis).normalized()
        axis = u.cross(tangent)
        t = i/(len(curve)-1)
        radius = width*(.018+.982*sin(pi*t)**.64 if taper else 1)
        for k in range(n):
            a = tau*k/n
            shine = 1.46 if taper and k==n//4 and .17<t<.48 else 1
            vertex(p+radius*(u*cos(a)+axis*depth*sin(a)),color,shine*(.65+.35*abs(sin(a))))
    loft(start,n)


# Face, including continuous underside of jaw, cheekbones and nose bridge.
rings = [
 (-.012,.013,.165,.149,.004),(-.006,.051,.186,.104,.025),
 (.014,.098,.204,.052,.069),(.045,.149,.212,.013,.105),
 (.079,.186,.221,-.01,.134),(.1,.201,.224,-.021,.153),
 (.111,.205,.226,-.023,.162),(.119,.208,.227,-.024,.17),
 (.127,.211,.228,-.025,.173),(.146,.215,.229,-.026,.177),
 (.17,.217,.228,-.025,.18),(.205,.22,.226,-.021,.181),
 (.241,.222,.225,-.02,.179),(.289,.217,.211,-.02,.174),
 (.34,.198,.188,-.02,.163),(.386,.145,.133,-.02,.128),(.419,.063,.055,-.02,.055)]
for y,w,front,base,back in rings:
    for i in range(72):
        a = tau*i/72
        x,z = w*sin(a),cos(a)
        nose = .022*exp(-(x*x/.00034+(y-.119)**2/.00029))+.009*exp(-(x*x/.00025+(y-.145)**2/.0012))
        cheek = .007*exp(-((abs(x)-.116)**2/.0017+(y-.12)**2/.001))
        depth = (front-base)*z**.77+nose+cheek if z>0 else back*z
        light = min(1,max(0,(z-.1)*2),max(0,(y+.005)*25))
        vertex((x,y,base+depth),0xffffff if light==1 else 0xffe4d6,.72+.28*light,
               (.5+2*(x if z>0 else (w if x>0 else -w)),(y+.01)/.46))
loft(0,72)
finish('Visage')

ball((0,.258,-.054),(.248,.216,.224),0x39211f,28)
for s in [-1,1]:
    def lock(c,w,*points,d=.63):
        strand(c,[(s*x,y,z) for x,y,z in points],w,d)
    ball((s*.224,.132,.006),(.045,.062,.036),0xffc88e)
    ball((s*.26,.133,.013),(.011,.04,.023),0xcb7953)
    lock(0xffcd94,.009,(.271,.102,.012),(.271,.147,.017),(.266,.16,-.006))
    # Swept layers converge at the nape, with a few free wisps.
    for i in range(6):
        a=i*.305
        x,z=.246*cos(a),-.048-.219*sin(a)
        lock([0x543127,0x402421,0x673e30][i%3],.062,
             (.006,.432,.071-i*.027),(x*.71,.414,z*.63),(x,.305,z),
             (x*.72,.181,z-.067),(.008,.084,-.251),d=.78)
    lock(0x4d2b23,.047,(.071,.437,-.018),(.198,.382,-.163),(.216,.291,-.224),(.122,.172,-.287),(.012,.091,-.284))
    lock(0x8c5437,.006,(.137,.414,-.113),(.219,.351,-.211),(.24,.293,-.248),(.19,.218,-.272))
    lock(0x321c1a,.012,(.045,.45,-.041),(.165,.414,-.157),(.183,.333,-.245),(.11,.202,-.291),(.009,.124,-.298))
    lock(0x45251f,.075,(.018*s,.373,.148),(.088,.36,.18),(.176,.29,.135),(.22,.157,.085))
    lock(0x60382a,.055,(.018*s,.37,.176),(.103,.407,.172),(.2,.335,.143),(.245,.158,.057))
    lock(0x995b3a,.009,(.032*s,.389,.2),(.105,.423,.204),(.174,.379,.185),(.218,.314,.159))
    lock(0x2c191a,.015,(.028*s,.373,.183),(.128,.349,.206),(.199,.278,.163),(.227,.157,.075))
    lock(0x38201d,.019,(.008*s,.384,.196),(.126,.317,.202),(.18,.19,.162),(.189,.051,.151),(.131,-.029+.03*s,.164))
    lock(0x81472e,.004,(.092,.358,.21),(.158,.277,.2),(.176,.201,.179),(.187,.08,.158))
    lock(0x37201e,.008,(.047,.427,.149),(.186,.417,.144),(.264,.278,.101),(.248,.21,.085))
    lock(0x965c40,.007,(.074,.451,.064),(.192,.402,.038),(.253,.314,.025),(.259,.242,-.069))
    lock(0x30191b,.009,(.073,.462,.026),(.206,.421,-.057),(.284,.292,-.116),(.241,.213,-.204),(.054,.102,-.265))
finish('Locks')

for i in range(-3,4):
    x=i*.029
    strand([0x34201c,0x553126,0x734432][i%3],[(0,.015,0),(x*.6,-.104,-.115),
           (x,-.251,-.152+.024*sin(i*3.7)),(x*.92,-.423,-.133+.033*cos(i*3)),
           (x*.28-.042,-.665+.039*abs(i),-.155-.012*i)],.053)
for i in range(4):
    ball((0,-.012*i,-.028-.016*i),(.083,.058,.059),[0x125061,0x219499][i%2])
for s in [-1,1]:
    x=s*.047
    strand(0x13989e,[(0,0,-.085),(x,-.132,-.205),(x,-.283,-.233)],.008,taper=False)
    ball((x,-.282,-.233),(.021,.024,.021),0x1ec5c7)
    ball((x,-.31,-.233),(.015,.015,.015),0xffbd44)
    strand(0x106272,[(x,-.305,-.233),(x,-.367,-.24),(x*1.12,-.413,-.248)],.018)
finish('Ponytail',(0,.238,.105))

# Bent hardwood with cut branches, a wrapped grip and grain.
spine = [(0,-.21,0),(0,.26,0),(.041,.61,0),(-.012,.968,.012),(0,1.377,0)]
strand(0x94512e,spine,.052,n=12,taper=False)
for s in [-1,1]:
    strand(0xd89751,[(x+.029*s,y,z+.043) for x,y,z in spine],.004)
    y=.59 if s>0 else 1.025
    x=.041 if s>0 else -.012
    end=(x+s*.104,y+.147,0)
    strand(0x774027,[(x,y,0),(x+s*.069,y+.07,0),end],.026,taper=False)
    ball(end,(.025,.019,.025),0xe1af67)
ball((0,1.344,0),(.068,.072,.069),0x9e5b33)
ball((0,1.398,0),(.051,.021,.051),0xe4ad64)
for i in range(10):
    y=-.183+i*.041
    strand([0xe3b972,0xc88b4a,0x995b36][i%3],
           [(0,y,0),(0,y+.007,0),(0,y+.037,0)],.059,n=12,taper=False,steps=1)
finish('Branch',(.62,0,-.6))

# Round shield with clipped plank ends, a raised rim and brass sun compass.
strand(0x4a2922,[(0,0,-.036),(0,0,.036)],.341,n=48,taper=False,steps=1)
for i in range(-3,4):
    x=i*.089
    start=len(verts)
    for j in range(7):
        a=x+.042*(j/3-1)
        h=sqrt(.325**2-a*a)
        for y,z in [(-h,.02),(h,.02),(h,.049),(-h,.049)]:
            vertex((a,y,z),[0xc98143,0xd59654,0xbe7440][i%3])
    loft(start,4)
    for k in [-1,1]:
        strand(0x92512d,[(x+k*.023,.76*h*j,.05) for j in [-1,-.4,.3,1]],.0035)
for z,r,c,w in [(.04,.327,0x573120,.021),(.059,.319,0xe8b05e,.006),(.054,.109,0x6d3c23,.009)]:
    strand(c,[(r*sin(i*tau/48),r*cos(i*tau/48),z) for i in range(49)],w,taper=False,steps=1)
for i in range(8):
    a=i*tau/8
    ball((.288*sin(a),.288*cos(a),.054),(.016,.016,.012),0xffca70,8)
    strand(0xffce76,[(r*sin(a),r*cos(a),.057) for r in [.067,.124,.233 if i%2==0 else .16]],.019,.3)
ball((0,0,.05),(.093,.093,.044),0x724026,20)
ball((0,0,.074),(.062,.062,.033),0xe8a44a,16)
strand(0x542e20,[(0,-.16,-.03),(0,-.103,-.112),(0,.103,-.112),(0,.16,-.03)],.036,taper=False)
finish('Buckler',(-.75,0,0))

# Shared pickups. Keep each item in a single mesh and draw the spark separately.
for y,r in [(.095,.018),(.067,.108),(.122,.17),(.29,.231),(.409,.223),
            (.485,.175),(.5,.115),(.482,.066),(.444,.014)]:
    for k in range(18):
        a=tau*k/18
        f=r*(1+.031*sin(5*a))
        vertex((f*sin(a),y+.009*sin(5*a),f*cos(a)),0xff3920 if y>.31 else 0xd61910,.89+.11*sin(5*a))
loft(0,18)
strand(0x63381d,[(0,.427,0),(.015,.537,0),(.058,.622,0)],.014,taper=False)
strand(0x89c334,[(.023,.555,0),(.132,.628,0),(.248,.602,-.032)],.058,1.35)
strand(0xc2db4e,[(.023,.555,.008),(.132,.627,.079),(.248,.602,-.032)],.006)
finish('Windfruit',(-1.35,0,0))


def plank(x,y,z,w,h,d,c):
    start=len(verts)
    a,b=w/2,h/2
    bevel=min(.018,a*.25,b*.25)
    for depth in [-d/2,d/2]:
        for u,v in [(-a+bevel,-b),(a-bevel,-b),(a,-b+bevel),(a,b-bevel),
                    (a-bevel,b),(-a+bevel,b),(-a,b-bevel),(-a,-b+bevel)]:
            vertex((x+u,y+v,z+depth),c)
    loft(start,8)


def lid(x,w,r,c):
    start=len(verts)
    for side in [-1,1]:
        for j in range(13):
            a=pi*j/12
            vertex((x+w*side/2,.627+r*sin(a),r*cos(a)),c,.84+.16*(j%2))
    loft(start,13)


brass=0xf4b54e
plank(0,.318,0,1.36,.62,.79,0x452221)
for i in range(3):
    plank(0,.113+i*.2,0,1.39,.189,.823,[0x884225,0xa7532a,0x9a4928][i])
lid(0,1.39,.417,0xac5829)
for side in [-1,1]:
    x=.533*side
    plank(x,.32,0,.167,.64,.859,0x542c22)
    plank(x,.32,0,.106,.635,.875,0xcc8236)
    lid(x,.161,.432,0x61341d)
    lid(x,.11,.446,brass)
    for y in [.142,.48]:
        ball((x,y,.441),(.031,.031,.018),0xffdf91,8)
    for j in range(3):
        strand(0xe09a50,[(x*.8,.108+j*.2,.414),(x*.58,.12+j*.2,.414),(x*.27,.108+j*.2,.414)],.006)
plank(0,.626,0,1.43,.052,.887,brass)
plank(0,.063,0,1.42,.08,.855,0x683722)
plank(0,.59,.45,.272,.296,.045,0x4a251e)
plank(0,.59,.48,.217,.251,.033,brass)
ball((0,.614,.5),(.047,.047,.017),0x242239,10)
plank(0,.568,.503,.04,.083,.012,0x242239)
finish('Coffer',(0,0,-1.73))

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.color_type='VERTEX'
            area.spaces.active.region_3d.view_distance=2.7
folder=root/'art.local'
folder.mkdir(exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Lan051-generated.blend'))
bpy.ops.export_scene.gltf(filepath=str(root/'public/rig/Lan051.glb'),export_format='GLB',
                          export_vertex_color='ACTIVE',export_animations=False)
