"""Strip unneeded animation clips from the CC0 KayKit character GLBs."""
import json,struct,sys,pathlib
keep='Idle Walking_A Running_A Jump_Start Jump_Idle Jump_Land Dodge_Forward Blocking Block_Hit Hit_A Hit_B Death_A 1H_Melee_Attack_Chop 1H_Melee_Attack_Slice_Horizontal 1H_Melee_Attack_Slice_Diagonal 1H_Melee_Attack_Stab 2H_Melee_Attack_Spin 2H_Ranged_Aiming 2H_Ranged_Shoot'.split()
keep += '''Running_B Walking_B Walking_C Walking_Backwards Running_Strafe_Left
 Running_Strafe_Right Dodge_Backward Dodge_Left Dodge_Right Block Block_Attack
 Interact PickUp Use_Item Cheer Sit_Floor_Down Sit_Floor_Idle Sit_Floor_StandUp
 Unarmed_Idle Jump_Full_Long Jump_Full_Short'''.split()
def pack(src,out):
 b=pathlib.Path(src).read_bytes()
 size=struct.unpack_from('<I',b,12)[0]
 g=json.loads(b[20:20+size])
 data=b[28+size:]
 g['animations']=[a for a in g['animations'] if a['name'] in keep and out=='Knight']
 # Remove editor controls and scale tracks, which are never played.
 for anim in g['animations']:
  channels=[];samplers=[]
  for ch in anim['channels']:
   target=ch['target']
   name=g['nodes'][target['node']]['name']
   if target['path']=='scale' or 'IK' in name or name.startswith('control-'):continue
   sampler=anim['samplers'][ch['sampler']]
   if target['path']=='translation' and name not in ['hips','root']:
    acc=g['accessors'][sampler['output']]
    buf=g['bufferViews'][acc['bufferView']]
    dest=g['nodes'][target['node']].get('translation',[0,0,0])
    off=buf.get('byteOffset',0)+acc.get('byteOffset',0)
    if all(abs(v-dest[i%3])<.00001 for i,v in enumerate(struct.unpack_from('<%df'%(3*acc['count']),data,off))):continue
   ch['sampler']=len(samplers)
   samplers.append(sampler);channels.append(ch)
  anim.update(channels=channels,samplers=samplers)
 access=[];views=[];blob=bytearray();vmap={};amap={}
 def view(obj):
  i=obj['bufferView']
  if i not in vmap:
   v=g['bufferViews'][i].copy()
   off=v.get('byteOffset',0)
   v['byteOffset']=len(blob)
   blob.extend(data[off:off+v['byteLength']])
   blob.extend(bytes(-len(blob)%4))
   vmap[i]=len(views);views.append(v)
  obj['bufferView']=vmap[i]
 def attr(obj,k):
  i=obj[k]
  if i not in amap:
   a=g['accessors'][i].copy()
   view(a)
   amap[i]=len(access);access.append(a)
  obj[k]=amap[i]
 for im in g['images']:view(im)
 for s in g['skins']:attr(s,'inverseBindMatrices')
 for m in g['meshes']:
  for p in m['primitives']:
   attr(p,'indices')
   for k in p['attributes']:attr(p['attributes'],k)
 for anim in g['animations']:
  for s in anim['samplers']:attr(s,'input');attr(s,'output')
 if not g['animations']:del g['animations']
 g.update(accessors=access,bufferViews=views,buffers=[{'byteLength':len(blob)}])
 meta=json.dumps(g,separators=(',',':')).encode();meta+=b' '*(-len(meta)%4)
 pathlib.Path('public/rig/'+out+'.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(meta)+len(blob)+28,len(meta),b'JSON')+meta+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
pack(sys.argv[1],'Knight')
pack(sys.argv[2],'Rogue')
