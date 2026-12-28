"""Build mipmapped ETC1S textures using Blender 5.3's bundled libktx on macOS."""
import bpy
import ctypes as c
import numpy as np
from pathlib import Path

# Mirrors ktxTextureCreateInfo from libktx. VK_FORMAT_R8G8B8_UNORM preserves
# the terrain shader's original non-colour sampling of the JPG channels.
class Info(c.Structure):
    _fields_=[('glInternalformat',c.c_uint),('vkFormat',c.c_uint),('pDfd',c.c_void_p),
              ('width',c.c_uint),('height',c.c_uint),('depth',c.c_uint),('dimensions',c.c_uint),
              ('levels',c.c_uint),('layers',c.c_uint),('faces',c.c_uint),
              ('array',c.c_bool),('generateMipmaps',c.c_bool)]

lib=c.CDLL(str(Path(bpy.app.binary_path).parents[1]/'Resources/lib/libktx.dylib'))
def check(code):
    if code:
        raise RuntimeError('libktx returned '+str(code))

for path in (Path(__file__).resolve().parents[1]/'public/world').glob('*.jpg'):
    image=bpy.data.images.load(str(path))
    image.colorspace_settings.name='Non-Color'
    w,h=image.size
    assert w==h and w==1024
    pixels=np.empty(w*h*4,dtype=np.float32)
    image.pixels.foreach_get(pixels)
    rgb=pixels.reshape(h,w,4)[:,:,:3]
    info=Info(0,23,None,w,h,1,2,11,1,1,False,False)
    tex=c.c_void_p()
    check(lib.ktxTexture2_Create(c.byref(info),1,c.byref(tex)))
    try:
        for level in range(info.levels):
            packed=np.ascontiguousarray(np.rint(rgb*255),dtype=np.uint8)
            check(lib.ktxTexture2_SetImageFromMemory(tex,level,0,0,c.c_void_p(packed.ctypes.data),c.c_size_t(packed.nbytes)))
            if len(rgb)>1:
                rgb=rgb.reshape(len(rgb)//2,2,len(rgb)//2,2,3).mean(axis=(1,3))
        check(lib.ktxTexture2_CompressBasis(tex,205))
        check(lib.ktxTexture2_WriteToNamedFile(tex,bytes(path.with_suffix('.ktx2'))))
    finally:
        lib.ktxTexture2_Destroy(tex)
