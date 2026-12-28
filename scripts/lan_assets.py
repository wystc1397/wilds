"""Build Lan's interchangeable parts. Coordinates are joint-local, Y up."""
from math import sin, cos, pi, exp, sqrt
from pathlib import Path
import sys
import bpy

game = "--game" in sys.argv
studio = "--studio" in sys.argv or game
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
    if name in ('Visage','Coat'):
        layer = mesh.uv_layers.new()
        for loop in mesh.loops:
            layer.data[loop.index].uv = uv[loop.vertex_index]
        if name=='Coat':
            for poly in mesh.polygons:
                if len(poly.vertices)==4 and any(uv[v][0]>.95 for v in poly.vertices):
                    for i in poly.loop_indices:
                        if layer.data[i].uv.x==0:
                            layer.data[i].uv.x=1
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
if studio:
    # Refine the profile without changing the painted eye and mouth landmarks.
    rings = [v for a,b in zip(rings,rings[1:]) for v in
             (a,tuple((x+y)/2 for x,y in zip(a,b)))] + [rings[-1]]
segments = 112 if studio else 72
for y,w,front,base,back in rings:
    for i in range(segments):
        a = tau*i/segments
        x,z = w*sin(a),cos(a)
        if game:
            x *= 1-.048*exp(-((y-.055)/.038)**2)
        nose = .022*exp(-(x*x/.00034+(y-.119)**2/.00029))+.009*exp(-(x*x/.00025+(y-.145)**2/.0012))
        cheek = .007*exp(-((abs(x)-.116)**2/.0017+(y-.12)**2/.001))
        depth = (front-base)*z**.77+nose+cheek if z>0 else back*z
        if game and z>0:
            depth-=.004*exp(-((abs(x)-.08)/.045)**2-((y-.17)/.03)**2)
            depth+=.003*exp(-(x/.05)**2-((y-.081)/.015)**2)
        light = min(1,max(0,(z-.1)*2),max(0,(y+.005)*25))
        vertex((x,y,base+depth),0xffffff if light==1 else 0xffe4d6,.72+.28*light,
               (.5+2*(x if z>0 else (w if x>0 else -w)),(y+.01)/.46))
loft(0,segments)
finish('Visage')

ball((0,.258,-.054),(.248,.216,.224),0x39211f,24)
for s in [-1,1]:
    def lock(c,w,*points,d=.63):
        strand(c,[(s*x,y,z) for x,y,z in points],w,d, n=10 if studio else 6,steps=6 if studio else 3)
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
    lock(0x2c191a,.015,(.042*s,.361,.155),(.128,.349,.206),(.199,.278,.163),(.227,.157,.075))
    lock(0x38201d,.019,(.008*s,.384,.196),(.126,.317,.202),(.18,.19,.162),(.189,.051,.151),(.124,-.07+.024*s,.169))
    lock(0x81472e,.004,(.092,.358,.21),(.158,.277,.2),(.176,.201,.179),(.187,.08,.158))
    lock(0x37201e,.008,(.047,.427,.149),(.186,.417,.144),(.264,.278,.101),(.248,.21,.085))
    lock(0x965c40,.007,(.074,.451,.064),(.192,.402,.038),(.253,.314,.025),(.259,.242,-.069))
    lock(0x30191b,.009,(.073,.462,.026),(.206,.421,-.057),(.284,.292,-.116),(.241,.213,-.204),(.054,.102,-.265))
    if studio:
        # Uneven fringe, tapered temple strands, and fine arcs off the crown.
        lock(0x522c24,.026,(.012,.397,.175),(.068,.362,.214),(.15,.295,.194),(.194,.216,.151),(.209,.126+.018*s,.126))
        lock(0x9e6242,.003,(.014,.389,.201),(.069,.362,.231),(.15,.295,.212),(.19,.224,.162))
        lock(0x502d26,.013,(.111,.421,.148),(.224,.358,.15),(.262,.245,.076),(.28,.196,.063))
        lock(0x3a2022,.006,(.09,.429,.142),(.208,.398,.136),(.275,.31,.096),(.259,.198,.037))
        lock(0x77452d,.004,(.012,.45,-.021),(.14,.484,-.052),(.244,.38,-.119),(.253,.236,-.189))
        lock(0x482520,.005,(.106,.406,.152),(.182,.316,.195),(.209,.178,.149),(.192,.074,.175),(.174,.022,.19))
        ball((s*.244,.092,.036),(.011,.012,.01),0xffce6b)
        ball((s*.244,.068,.04),(.009,.017,.01),0x15919a)
if studio:
    strand(0x522b25,[(-.077,.435,.104),(-.049,.359,.221),(.031,.312,.241),(.083,.254,.224)],.012)
    strand(0x4e2921,[(.048,.439,.072),(-.056,.509,.043),(-.132,.487,.035),(-.169,.45,.024)],.006)
    # Unequal parting over the forehead and layered feathered tips.
    for i in range(4):
        strand([0x542e24,0x693927,0x40201e,0x753f27][i],
               [(.106,.42,.11),(.044,.433-i*.017,.196),(-.058-i*.016,.377-i*.008,.225-i*.005),
                (-.145-i*.021,.29+i*.012,.196-i*.023),(-.171-i*.027,.182+i*.025,.147-i*.022)],.028,.48,n=10,steps=6)
    strand(0xb36f45,[(.062,.42,.201),(-.052,.383,.239),(-.124,.331,.224),(-.172,.263,.183)],.004)
    strand(0x442121,[(.056,.411,.187),(.004,.354,.238),(-.058,.297,.245),(-.112,.267,.217)],.008)
    strand(0x432021,[(.064,.391,.161),(.086,.361,.214),(.134,.281,.207),(.142,.19,.193)],.011)
    for i,(x,z,y) in enumerate(verts):
        # Reduce the bulge above the ears without disturbing their silhouette.
        verts[i]=(x*(1-.084*min(1,max(0,(y-.18)/.135))),z,y)
if game:
    for side in (-1,1):
        for j in range(3):
            strand([0x44221c,0x74442a,0x34201a][j],[(side*.04,.415,.16),(side*(.123+.02*j),.375,.201-.015*j),
                (side*(.221+.012*j),.273,.119-.023*j),(side*(.22+.017*j),.202-.016*j,.083),
                (side*(.19+.008*j),.088-.025*j,.114)],.009-.002*j,.54,n=6,steps=5)
        ball((side*.244,.047,.04),(.007,.008,.007),0xffd082,8)
finish('Locks')

for i in range(-2,3):
    x=i*.041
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
if studio and not game:
    # Retain grip size and shorten the projecting portion of the starter club.
    for i,(x,z,y) in enumerate(verts):
        verts[i]=(x,z,y-.53*max(0,y-.21))
finish('Branch',(.62,0,-.6))

# Round shield with clipped plank ends, a raised rim and brass sun compass.
strand(0x4a2922,[(0,0,-.036),(0,0,.036)],.341,n=48,taper=False,steps=1)
for i in range(-3,4):
    x=i*.089
    start=len(verts)
    for j in range(5):
        a=x+.042*(j/2-1)
        h=sqrt(.338**2-a*a)
        for y,z in [(-h,.02),(h,.02),(h,.049),(-h,.049)]:
            vertex((a,y,z),[0xc98143,0xd59654,0xbe7440][i%3])
    loft(start,4)
    for k in [-1,1]:
        strand(0x92512d,[(x+k*.023,.76*h*j,.05) for j in [-1,-.4,.3,1]],.0035)
for y in [-.158,.158]:
    strand(0x7e4527,[(-.296,y,.068),(.296,y,.068)],.031,n=8,taper=False,steps=1)
    for x in [-.201,.201]:
        for dx in [-.012,.009]:
            strand(0xf7c875,[(x+dx,y-.047,.05),(x+dx,y-.027,.101),(x+dx,y+.029,.101),(x+dx,y+.047,.05)],.012,n=5,taper=False,steps=2)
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

# Build a deform rig from the licensed bind transforms. The original actions
# are played on the same hierarchy in Three.js, not duplicated in this file.
import json, struct
from mathutils import Matrix, Quaternion
data=(root/'public/rig/Knight.glb').read_bytes()
nodes=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])['nodes']
basis=Matrix.Rotation(pi/2,4,'X')
rest={}
arm=bpy.data.armatures.new('Lan')
rig=bpy.data.objects.new('LanRig',arm)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
def bind(index,parent,world):
    node=nodes[index]
    if 'mesh' in node:
        return
    name=node['name'].replace('.','')
    x,y,z,w=node.get('rotation',[0,0,0,1])
    translation=V(node.get('translation',[0,0,0]))
    if name=='hips':
        translation.y+=.229
    if name.startswith(('lowerleg','foot')):
        translation.y*=1.61
    world=world@Matrix.LocRotScale(translation,Quaternion((w,x,y,z)),None)
    rest[name]=world
    bone=arm.edit_bones.new(name)
    bone.head=(0,0,0)
    bone.tail=(0,.105,0)
    bone.matrix=basis@world
    bone.parent=parent
    for child in node.get('children',[]):
        bind(child,bone,world)
bind(next(i for i,n in enumerate(nodes) if n['name']=='hips'),None,Matrix.Identity(4))
bpy.ops.object.mode_set(mode='OBJECT')

weights=[]
def attach(name,blend=None):
    for i in range(len(weights),len(verts)):
        x,z,y=verts[i]
        if name.startswith(('upperleg','lowerleg')):
            y*=1.61
        weights.append(blend(y/1.61 if name.startswith(('upperleg','lowerleg')) else y) if blend else {name:1})
        verts[i]=tuple(basis@rest[name]@V((x,y,-z)))

def skin(name):
    finish(name)
    obj=bpy.data.objects[name]
    groups={k:obj.vertex_groups.new(name=k) for k in rest}
    for i,row in enumerate(weights):
        assert abs(sum(row.values())-1)<.0001
        for key,w in row.items():
            if w>0:
                groups[key].add([i],w,'REPLACE')
    obj.modifiers.new('Deform','ARMATURE').object=rig
    obj.parent=rig
    weights.clear()

def cloth(c,profile,n=16,fold=0,tilt=0):
    if studio: n*=2
    start=len(verts)
    for y,w,d in profile:
        for i in range(n):
            a=i*tau/n
            f=1+fold*(cos(6*a+14*y)+.42*sin(9*a-10*y))
            vertex((w*sin(a)*f,y+tilt*sin(a),d*cos(a)*f),c,.96+.04*cos(6*a+14*y))
    loft(start,n)

def trim(c,y,w,d,h,tilt=0):
    cloth(c,[(y-h/2,w*.955,d*.955),(y-h*.31,w,d),(y+h*.31,w,d),(y+h/2,w*.955,d*.955)],16,0,tilt)

def blend(a,b,t):
    t=max(0,min(1,t))
    return {a:1-t,b:t}

sand,cream,sea,ink,hide,dark,brass,skinTone=0xffdda2,0xffebc3,0x175463,0x241f2a,0xa45b31,0x512e23,0xffbb45,0xffc28b
# Soft collar with opposing folds and overlapping edges.
cloth(skinTone,[(-.12,.087,.083),(.015,.077,.081),(.09,.096,.09)])
attach('head')
for y,w,h,t,c in [(.149,.282,.091,-.046,0xe6911c),(.178,.273,.084,.052,0xffb62e),(.22,.225,.066,-.029,0xffc84b)]:
    trim(c,y,w,w*.78,h,t)
if studio:
    strand(0xffd16b,[(-.259,.202,.067),(-.151,.172,.192),(.046,.133,.222),(.211,.12,.142),(.264,.144,.075)],.007)
    strand(0xc47723,[(-.239,.169,.113),(-.112,.14,.211),(.035,.117,.218),(.208,.104,.147)],.005)
    for radius,color,z in [(.042,0x8d5127,.182),(.037,brass,.191),(.026,sea,.201),(.016,0x37bdc0,.207)]:
        ball((.169,.169,z),(radius,radius,.011),color,16)
attach('chest')
trim(dark,.151,.224,.174,.09)
trim(hide,.151,.226,.178,.061)
trim(dark,.087,.251,.19,.038,-.039)
plank(0,.151,.187,.114,.092,.022,brass)
plank(0,.151,.203,.079,.057,.016,dark)
plank(-.038,.151,.216,.052,.013,.009,brass)
plank(.202,.064,.121,.154,.169,.104,hide)
plank(.202,.098,.181,.157,.088,.027,dark)
ball((.202,.065,.204),(.015,.015,.01),brass,8)
strand(brass,[(-.135,.115,.161),(-.163,-.006,.182),(-.231,-.028,.144),(-.241,.071,.097)],.009,taper=False)
if studio:
    for i in range(9):
        x=.136+.015*i
        strand(0xf7b670,[(x,.113,.196),(x+.009,.113,.196)],.0016,n=5,taper=False,steps=1)
    for i in range(6):
        a=-.82+i*.108
        ball((.229*sin(a),.151,.181*cos(a)),(.006,.006,.006),brass,8)
    for x in [-.092,.092]:
        plank(x,.151,.171,.021,.079,.019,0x69371f)
        ball((x,.17,.182),(.005,.005,.005),brass,8)
    for y in [.019,.042,.065]:
        ball((-.15,y,.19),(.012,.012,.012),0x149192,8)
    strand(brass,[(-.135,.115,.161),(-.15,.066,.19),(-.15,.022,.19),(-.163,-.006,.182)],.004,taper=False)
attach('spine')
ball((0,.104,0),(.183,.091,.097),sea)
attach('hips')
for side,s in [('l',1),('r',-1)]:
    upper,lower,wrist,hand,thigh,shin,foot=[k+side for k in ('upperarm','lowerarm','wrist','hand','upperleg','lowerleg','foot')]
    cloth(sand,[(-.082,.058,.061),(-.035,.098,.097),(.03,.112,.109),(.11,.101,.102),(.178,.118,.111),(.226,.103,.105),(.27,.077,.08)],16,.036)
    trim(sea,.164,.125,.121,.057)
    for i in range(12):
        zig=[]
        for j in range(3):
            a=(i+j*.5)*tau/12
            zig.append((.126*sin(a),.149+.03*(j%2),.122*cos(a)))
        strand(cream,zig,.004,n=4,steps=1,taper=False)
    attach(upper,lambda y:blend(upper,lower,(y-.188)/.108))
    cloth(skinTone,[(-.066,.074,.075),(.015,.082,.079),(.093,.068,.073),(.234,.047,.049),(.289,.05,.05)])
    trim(sand,.024,.112,.112,.076,.015*s)
    trim(cream,.067,.098,.1,.032,-.017*s)
    trim(ink,.232,.067,.065,.078)
    trim(brass,.214,.069,.067,.013)
    attach(lower,lambda y:blend(upper,lower,(y+.05)/.101) if y<.08 else blend(lower,wrist,(y-.216)/.09))
    cloth(ink,[(-.036,.054,.053),(.03,.051,.05),(.104,.063,.052)])
    if game:
        trim(0x644234,.018,.059,.06,.021,.013*s)
        trim(brass,.023,.06,.06,.004,.013*s)
    attach(wrist)
    ball((0,.055,0),(.068,.082,.055),ink)
    for i in range(4):
        x=(i-1.5)*.029
        y=.159-abs(i-1.2)*.009
        if game:
            ball((x,.102,.007),(.016,.022,.016),0xcc8959,8)
            ball((x,.129,-.068),(.014,.016,.013),skinTone,8)
        strand(skinTone,[(x,.087,-.012),(x,y,.002),(x,y+.009,-.047),(x,.135,-.067)],.016,n=10 if game else 6,steps=4 if game else 2,taper=False)
    strand(skinTone,[(s*.044,.051,-.02),(s*.067,.093,-.061),(s*.028,.118,-.082)],.022,n=7,steps=2,taper=False)
    attach(hand,lambda y:blend(wrist,hand,(y+.022)/.063))
    cloth(sea,[(-.026,.063,.062),(.048,.084,.081),(.126,.103,.102),(.19,.136,.134),(.222,.119,.12),(.249,.112,.114),(.274,.107,.107)],16,.055)
    attach(thigh,lambda y:blend(thigh,shin,(y-.152)/.149))
    cloth(sea,[(-.058,.111,.114),(.003,.126,.124),(.036,.115,.112),(.061,.094,.094),(.078,.103,.103),(.091,.084,.082)],16,.055)
    attach(shin,lambda y:blend(thigh,shin,(y+.075)/.149))
    cloth(hide,[(.056,.087,.086),(.08,.102,.099),(.12,.079,.08),(.17,.077,.081),(.19,.09,.085)],14,.025)
    trim(dark,.091,.11,.106,.042)
    plank(s*.105,.093,0,.023,.05,.064,brass)
    plank(s*.118,.093,0,.011,.028,.039,dark)
    trim(0x814025,.156,.088,.093,.026,.008)
    attach(shin)
    # Boot toe and sole in the foot's pitched coordinate frame.
    for y0,r,c in [(.112,.036,0x392325),(.073,.069,hide)]:
        start=len(verts)
        for z,w,h in [(-.122,.058,.81),(-.072,.089,1.14),(.011,.09,1),(.089,.101,.78),(.152,.087,.65),(.18,.042,.43)]:
            for j in range(12):
                a=tau*j/12
                y=y0+r*h*cos(a)
                vertex((w*sin(a),y*.72+z*.694,y*.694-z*.72),c)
        loft(start,12)
    attach(foot)
skin('Traveller')

# Tailored hem, pleats and triangular front slit. Keep separate UVs at the wrap.
for y,w,d,spine,chest,leg in [
    [-0.087, 0.356, 0.226, 0, 0, 1],
    [-0.068, 0.352, 0.225, 0, 0, 1],
    [-0.034, 0.346, 0.221, 0, 0, 0.98],
    [0.018, 0.336, 0.215, 0, 0, 0.94],
    [0.106, 0.324, 0.233, 0.02, 0, 0.32],
    [0.157, 0.304, 0.209, 0.13, 0, 0.05],
    [0.211, 0.268, 0.19, 0.48, 0, 0],
    [0.26, 0.22, 0.169, 0.88, 0, 0],
    [0.31, 0.19, 0.14, 1, 0, 0],
    [0.362, 0.18, 0.134, 1, 0, 0],
    [0.42, 0.191, 0.136, 0.85, 0.15, 0],
    [0.49, 0.207, 0.146, 0.53, 0.47, 0],
    [0.56, 0.222, 0.155, 0.15, 0.85, 0],
    [0.64, 0.244, 0.16, 0, 1, 0],
    [0.69, 0.247, 0.149, 0, 1, 0],
    [0.727, 0.216, 0.133, 0, 1, 0],
    [0.763, 0.117, 0.108, 0, 1, 0],
    [0.774, 0.052, 0.052, 0, 1, 0],
  ]:
    for i in range(48):
        a=tau*i/48
        x,z=sin(a),cos(a)
        f=1+.029*leg*cos(10*a)+.018*sin(a*7+16*y)
        split=leg*max(0,1-4*abs(x))**2
        v=y+split*.104
        v-=.046*leg
        vertex((w*x*f,v,z*d*f),0xffffff,1,(i/48,(y+.087)/.861))
        left=max(0,min(1,.5+x*3.5))
        weights.append({'hips':1-spine-chest-leg,'spine':spine,'chest':chest,'upperlegl':leg*left,'upperlegr':leg*(1-left)})
        verts[-1]=tuple(basis@rest['hips']@V((w*x*f,v,z*d*f)))
loft(0,48)
skin('Coat')

for j in range(2):
    start=len(verts)
    for i in range(16):
        t=i/15
        for k in range(6):
            a=k*tau/6
            width=(.048+.035*t)*sin(a)
            vertex((t*(.632-j*.056)+.013*cos(a),.073*sin(t*4)+width-j*.18*t,-.65*t+.014*cos(a)-t**4*width),0xffba33 if j else 0xffcc4c)
    loft(start,6)
finish('Sash')
for name,offset in [('Visage',(0,0,0)),('Locks',(0,0,0)),('Ponytail',(0,.238,.105)),('Sash',(.107,.165,.19))]:
    obj=bpy.data.objects[name]
    joint='chest' if name=='Sash' else 'head'
    if joint=='head':
        obj.data.transform(Matrix.Diagonal((.85,1 if name=='Ponytail' else .85,1.23 if name=='Ponytail' else .85,1)))
    obj.location=basis@rest[joint].translation+V(offset)*(.85 if joint=='head' else 1)
    mod=obj.modifiers.new('Deform','ARMATURE')
    mod.object=rig
    obj.vertex_groups.new(name=joint).add(list(range(len(obj.data.vertices))),1,'REPLACE')
    obj.parent=rig

face=bpy.data.objects['Visage']
face.shape_key_add(name='Basis')
for mood in ['Smile','Blink']:
    morph=face.shape_key_add(name=mood)
    for v in morph.data:
        x,z,y=v.co
        if z>-.14: continue
        if mood=='Smile':
            v.co.z+=.01*exp(-((abs(x)-.102)**2/.002+(y-.102)**2/.001))
            v.co.z-=.009*max(0,1-y/.079)
        else:
            v.co.y+=.007*exp(-((abs(x)-.076)**2/.001+(y-.168)**2/.0006))
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.color_type='VERTEX'
            area.spaces.active.region_3d.view_distance=2.7
folder=root/'art.local'
folder.mkdir(exist_ok=True)
bpy.context.preferences.filepaths.save_version=0

bpy.ops.export_scene.gltf(filepath=str(root/('public/rig/Lan100.glb' if game else 'studio/Lan.glb' if studio else 'public/rig/Lan090.glb')),export_format='GLB',
                          export_meshopt_compression_enable=True,export_meshopt_extension="EXT_meshopt_compression",
                          export_all_influences=False,export_vertex_color='ACTIVE',export_animations=False)

# Pack the game's painted artwork for inspection in the editable project.
# The runtime switches expression textures itself.
for obj in bpy.context.scene.objects:
    if obj.type!='MESH':
        continue
    mat=bpy.data.materials.new(obj.name)
    mat.use_nodes=True
    tree=mat.node_tree
    if obj.name in ('Visage','Coat'):
        tex=tree.nodes.new('ShaderNodeTexImage')
        artwork='smile.png' if obj.name=='Visage' else 'coat.png'
        source=folder/('Lan-'+artwork)
        tex.image=bpy.data.images.load(str(source if studio and source.exists() else root/'docs/lan'/artwork))
        tex.image.pack()
    else:
        tex=tree.nodes.new('ShaderNodeVertexColor')
        tex.layer_name='Paint'
    tree.links.new(tex.outputs['Color'],tree.nodes.get('Principled BSDF').inputs['Base Color'])
    obj.data.materials.append(mat)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='TEXTURE'
            view.region_3d.view_location=(0,0,.97)
            view.region_3d.view_rotation=Quaternion((1,0,0),pi/2)
            view.overlay.show_overlays=False
bpy.ops.wm.save_as_mainfile(filepath=str(folder/('Lan100.blend' if game else 'Lan-Studio.blend' if studio else 'Lan090-generated.blend')))
