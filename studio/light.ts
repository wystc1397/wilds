import * as T from 'three'
const tint = { value: new T.Color() },
  rim = { value: new T.Color() },
  sun = { value: new T.Vector3() }
export function timeOfDay(i: number) {
  tint.value.set([0xfffafa, 0xffca99, 0x9ebaff][i])
  rim.value.set([0xffe4ab, 0xff9e45, 0x84d6ff][i])
  sun.value.set([0.46, 0.87, -0.72][i], [0.74, 0.18, 0.52][i], 0.55).normalize()
}
const worldSun = new T.Vector3(-108, 124, -41).normalize()
const day = new T.Color(0xfffafa),
  night = new T.Color(0xa6bfff),
  gold = new T.Color(0xffbb86)
export function skyLight(camera: T.Camera, sky: T.Vector3) {
  camera.updateMatrixWorld()
  sun.value.copy(worldSun).transformDirection(camera.matrixWorldInverse)
  tint.value
    .copy(night)
    .lerp(day, sky.x)
    .lerp(gold, sky.y * 0.62)
    .multiplyScalar(1 - 0.16 * sky.z)
  rim.value
    .copy(night)
    .lerp(gold, sky.x)
    .multiplyScalar(1 - 0.6 * sky.z)
}
export function shade(root: T.Group, parts: T.Object3D) {
  const hair = ['Locks', 'Ponytail'].map(
    (n) => (parts.getObjectByName(n) as T.Mesh).geometry,
  )
  root.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      !(o.material instanceof T.MeshBasicMaterial) ||
      o.material.side === T.BackSide
    )
      return
    const face = o.name === 'Expression',
      locks = hair.includes(o.geometry)
    if (!face) o.material = o.material.clone()
    const m = o.material as T.MeshBasicMaterial
    m.customProgramCacheKey = () => (face ? 'skin' : locks ? 'silk' : 'cloth')
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tint, rim, sun })
      const values = 'varying vec3 N; varying vec3 P;\n'
      s.vertexShader =
        values +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
 #include <begin_vertex>
 P=position;
 #ifdef USE_SKINNING
 N=normalize(transformedNormal);
 #else
 N=normalize(normalMatrix*normal);
 #endif
 `,
        )
      s.fragmentShader =
        values +
        'uniform vec3 tint,rim,sun;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
 #include <color_fragment>
 vec3 n=normalize(N);
 float key=dot(n,sun);
 float shadow=smoothstep(-.08,.055,key);
 vec3 shade=mix(vec3(.46,.49,.66),vec3(1.),shadow);
 float glint=pow(1.-max(0.,n.z),3.)*smoothstep(-.25,.48,key);
 ${
   face
     ? `
 shade=mix(vec3(.82,.65,.65),vec3(1.),smoothstep(-.19,-.05,key));
 shade*=mix(vec3(1.),vec3(.85,.61,.54),smoothstep(.20,.27,P.y+.32*abs(P.x)));
 `
     : ''
 }
 diffuseColor.rgb*=shade*(.98+.11*smoothstep(.64,.72,key));
 ${
   locks
     ? `
 float band=abs(P.y-.298-.025*sin(17.*P.x)-.032*n.y);
 float gloss=(1.-smoothstep(.006,.031,band))*max(.0,key);
 diffuseColor.rgb+=vec3(.21,.102,.044)*gloss;
 `
     : ''
 }
 diffuseColor.rgb=diffuseColor.rgb*tint + rim*(.36*glint+.026*max(-n.y,0.));
 `,
        )
    }
  })
}
