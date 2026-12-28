import * as T from 'three'
import { skyState } from './landscape'
export function tunic() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const c = canvas.getContext('2d')!
  c.fillStyle = '#ffdfaa'
  c.fillRect(0, 0, 1024, 512)
  c.lineJoin = 'round'
  const stroke = (d: string, color: string, width: number) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke(new Path2D(d))
  }
  for (const s of [-1, 1]) {
    c.save()
    c.translate(s === 1 ? 0 : 1024, 0)
    c.scale(s, 1)
    stroke('M92 0 L0 224 M0 260 L46 480 H512 M512 260 L466 480', '#155163', 37)
    stroke(
      'M74 0 L62 16 L68 31 L52 46 L58 61 L42 76 L48 91 L32 106 L38 121 L22 136 L28 151 L12 166 L18 181 L2 196',
      '#ffe3ac',
      5,
    )
    stroke('M0 260 L46 503 M512 260 L466 503', '#ffe3ac', 5)
    c.restore()
  }
  let zig = 'M0 470'
  for (let i = 1; i <= 64; i++) zig += ' L' + i * 16 + ' ' + (i % 2 ? 491 : 470)
  stroke(zig, '#ffdfaa', 5)
  c.translate(111, 108)
  c.scale(1.43, 1.43)
  stroke('M0 -8 L9 0 L0 8 L-9 0 Z', '#fff', 4)
  for (let i = 0; i < 3; i++) {
    c.rotate((Math.PI * 2) / 3)
    c.fillStyle = 'white'
    c.fill(
      new Path2D('M0 -9 Q-2 -29 23 -28 Q10 -25 14 -20 L9 -21 Q11 -15 0 -9'),
    )
  }
  const map = new T.CanvasTexture(canvas)
  map.flipY = false
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshBasicMaterial({ map, side: T.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying float light;\n' +
      s.vertexShader.replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
 light=dot(normalize(transformedNormal),mat3(viewMatrix)*normalize(vec3(-.8,1.,-.35)));`,
      )
    s.uniforms.skyState = skyState
    s.fragmentShader =
      'uniform vec3 skyState;varying float light;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
 diffuseColor.rgb*=mix(vec3(.4,.49,.74),vec3(1.),skyState.x);
 diffuseColor.rgb*=mix(vec3(.62,.54,.5),vec3(1.),smoothstep(-.25,-.15,light));`,
      )
  }
  return mat
}
