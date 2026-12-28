import { surfaces } from './textures'
import * as T from 'three'
import {
  ground,
  clamp,
  sin,
  cos,
  PI,
  hypot,
  slope,
  trail,
  abs,
} from './terrain'
let seed = 84956
const rand = () =>
  ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
export const clock = { value: 0 },
  playerPos = { value: new T.Vector3() }
const noise = new T.DataTexture(
  Uint8Array.from({ length: 256 * 256 }, () => rand() * 256),
  256,
  256,
  T.RedFormat,
)
noise.magFilter = noise.minFilter = T.LinearFilter
noise.wrapS = noise.wrapT = T.RepeatWrapping
noise.needsUpdate = true
const heights = new Uint8Array(401 * 401)
for (let i = 0; i < heights.length; i++)
  heights[i] =
    clamp(
      (ground((i % 401) * 2 - 400, Math.floor(i / 401) * 2 - 400) + 32) / 160,
    ) * 255
const elevation = new T.DataTexture(heights, 401, 401, T.RedFormat)
elevation.magFilter = elevation.minFilter = T.LinearFilter
elevation.needsUpdate = true
export const skyState = { value: new T.Vector3(1, 0, 0) }
const wind = { skyState, t: clock, noiseMap: { value: noise } }
const atmosphere = `
uniform vec3 skyState;
uniform sampler2D noiseMap;
uniform float t;
float grain(vec2 uv){return texture2D(noiseMap,uv/256.).r;}
float fbm(vec2 p){return .53*grain(p)+.27*grain(2.13*p)+.13*grain(4.5*p)+.07*grain(9.4*p);}
vec3 haze(vec3 col,float dist){
return mix(col,vec3(.735,.855,.96),1.-exp(-dist*(.00104+dist*.000012)));
}
`
export function skyDome() {
  return new T.Mesh(
    new T.SphereGeometry(635, 36, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: wind,
      vertexShader:
        'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        atmosphere +
        `
 varying vec3 v;
 void main(){
 vec3 d=normalize(v);float r=distance(d,normalize(vec3(-.66,.241,-1.)));
 float air=smoothstep(-.08,.43,d.y);
 vec3 c=mix(vec3(1.,.978,.84),vec3(.04,.41,.83),pow(air,.42));
 vec2 p=d.xz/(max(.0,d.y)+.075)*1.8+vec2(t*.018,.1);
 float n=fbm(p*.72)+.064*grain(p*18.)+.05*grain(p*6.);
 float a=smoothstep(.52,.56,n);
 float lum=smoothstep(.35,.66,fbm(p+vec2(.12,.35)));
 c=mix(c,mix(vec3(.99,.99,1.),vec3(.68,.78,.91),smoothstep(.48,.58,lum)*.68),a*smoothstep(-.05,.13,d.y));
 c+=smoothstep(.515,.55,n)*(1.-smoothstep(.55,.64,n))*vec3(.2,.142,.07);
 c+=vec3(.56,.35,.12)*exp(-4.9*r)+.64*(1.-smoothstep(.039,.045,r))+.34*exp(-18.*r);
 float light=skyState.x;
 vec3 stars=mix(vec3(.26,.32,.53),vec3(.032,.058,.16),air);
 vec2 skyUV=d.xz/(1.1+d.y)*97.;
 float dotStar=step(.982,grain(floor(skyUV)+.5))*(1.-smoothstep(.0,.145,length(fract(skyUV)-.5)));
 stars+=dotStar*smoothstep(.08,.27,d.y)+.8*(1.-smoothstep(.034,.037,r))+.25*exp(-12.*r)+a*.065;
 c=mix(stars,c,light);
 c=mix(c,vec3(1.,.49,.26),skyState.y*(1.-air)*.74);
 c=mix(c,vec3(.49,.55,.64)*(.54+.46*light)+.16*n,.78*skyState.z);
 gl_FragColor=vec4(c,1.);}`,
    }),
  )
}
export function terrainShader(mat: T.MeshLambertMaterial) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wind, surfaces)
    s.vertexShader =
      'varying vec3 P;varying vec3 N;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n P=position;N=normal;',
      )
    s.fragmentShader =
      atmosphere +
      'varying vec3 P;varying vec3 N;uniform sampler2D grassTex,rockTex,soilTex;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
 vec3 weights=pow(abs(normalize(N)),vec3(4.));weights/=max(.001,dot(weights,vec3(1.)));
 float dist=distance(cameraPosition,P);
 float n=grain(P.xz*.35), detail=grain(P.xz*1.14);
 float road=(1.-smoothstep(1.18,2.05,abs(P.x-12.*sin(P.z*.046)-4.*sin(P.z*.11))+n*.78))* (1.-smoothstep(150.,195.,abs(P.z)));
 vec3 grassSample=texture2D(grassTex,P.xz*.195).rgb;
 vec3 rockSample=weights.x*texture2D(rockTex,P.zy*.086).rgb+weights.y*texture2D(rockTex,P.xz*.086).rgb+weights.z*texture2D(rockTex,P.xy*.086).rgb;
 float biome=grain(P.xz*.043);
 vec3 meadow=mix(vec3(.038,.34,.116),vec3(.56,.77,.091),smoothstep(.08,.89,biome+.25*n-.09));
 meadow*=.80+.32*grassSample.g+.09*detail;
 vec3 earth=texture2D(soilTex,P.xz*.23).rgb;
 meadow=mix(meadow,vec3(.74,.45,.198)*(.5+earth.r*1.32),road);
 meadow=mix(vec3(.85,.67,.39)*(.69+earth.r),meadow,smoothstep(.35,1.85,P.y+.35*n));
 float steep=1.-smoothstep(.63,.87,N.y+.16*(n-.5)+.09*(rockSample.g-.5));
 vec3 stone=mix(vec3(.23,.285,.36),vec3(.51,.56,.61),smoothstep(.40,.46,rockSample.g*.32+biome*.35+N.y*.42));
 vec2 wall=vec2(P.x*.118+P.z*.149,P.y*.25+biome*2.);
 float stratum=grain(wall)+.37*grain(wall*2.78);
 float cracks=smoothstep(.45,.74,stratum+rockSample.r*.3);
 stone=mix(vec3(.117,.149,.196),vec3(.42,.43,.431),cracks);
 float ledge=fract(P.y*.38+.16*sin(P.x*.65+P.z*.38)+.39*stratum);
 float cut=1.-.23*cracks*(1.-smoothstep(.01,.11,ledge));
 float moss=smoothstep(.42,.82,N.y+biome*.21)*smoothstep(.37,.78,stratum);
 stone=mix(stone,vec3(.23,.34,.13),moss*.76);
 stone*=cut*(.57+.98*rockSample+.23*detail);
 stone+=vec3(.12,.098,.074)*smoothstep(.89,.99,ledge)*cracks;
 float shelf=smoothstep(.30,.82,N.y-.22*stratum+.24*biome);
 stone=mix(stone,meadow*.73,shelf*.74);
 vec3 ochre=mix(vec3(.44,.178,.11),vec3(.93,.54,.26),cracks);
 stone=mix(stone,ochre,.74*smoothstep(137.,171.,-P.z)*(1.-smoothstep(38.,69.,P.y)));
 vec3 base=mix(meadow,stone,steep);
 base=mix(base,vec3(.81,.93,.99),smoothstep(66.,78.,P.y+8.*biome-14.*steep+rockSample.r*8.));
 base*=.63+.43*smoothstep(.3,.64,grain(P.xz*.038+vec2(.085*t,0.)));
 base*=1.-.23*skyState.z;
 base=mix(base,vec3(.12,.22,.36),smoothstep(90.,315.,dist)*.23);
 diffuseColor.rgb=base;
 `,
      )
  }
}
export function lake() {
  return new T.Mesh(
    new T.PlaneGeometry(800, 800).rotateX(-PI / 2),
    new T.ShaderMaterial({
      uniforms: { ...wind, heightMap: { value: elevation }, hero: playerPos },
      vertexShader:
        'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        atmosphere +
        `
 varying vec3 p;uniform sampler2D heightMap;uniform vec3 hero;
 float groundAt(vec2 x){return texture2D(heightMap,(x+401.)/802.).r*160.-32.;}
 void main(){
 vec2 uv=p.xz;vec3 eye=normalize(cameraPosition-p);
 float d=distance(cameraPosition,p),depth=-groundAt(uv);
 float n=grain(uv*vec2(.67,3.4)+vec2(t*.6,-t*.8)),w=grain(uv*vec2(1.23,6.1)+t*.8);
 float wave=sin(uv.y*2.1+uv.x*.43+t*1.34+w*5.);
 float jitter=grain(uv*4.5+vec2(t*.34,t*.79));
 vec3 normal=normalize(vec3((n-.5)*.062,1.,(w+n-1.)*.064+.013*wave));
 normal.xz+=(jitter-.5)*skyState.z*.092;
 vec3 ray=reflect(-eye,normal);
 vec3 reflection=mix(vec3(.91,.965,1.),vec3(.28,.71,.95),smoothstep(.02,.72,ray.y));
 for(int i=1;i<=7;i++){
 float l=float(i*i)*3.5;
 if(groundAt(uv+ray.xz*l)>ray.y*l){reflection=mix(vec3(.08,.34,.36),vec3(.49,.64,.76),l/175.);break;}
 }
 vec3 col=mix(vec3(.3,.928,.773),vec3(.01,.64,.79),smoothstep(.0,14.,depth));
 col=mix(col,reflection,.13+.78*pow(1.-max(0.,dot(normal,eye)),2.35));
 float ripple=distance(hero.xz,uv);
 float foam=(1.-smoothstep(.0,.48,abs(depth-.12-.26*sin(t*1.37+uv.y+n))))*.95;
 foam+=.58*(1.-smoothstep(.03,.19,abs(depth-.84-.24*wave)))*smoothstep(.23,.74,w);
 col*=.87+.2*grain(uv*.124+vec2(t*.038,0.));
 foam+=smoothstep(.835,.9,.6*n+.4*w)*.6;
 if(hero.y<0.)foam+=smoothstep(.7,1.,sin(14.*ripple-t*7.))*(1.-smoothstep(.3,2.,ripple));
 float lace=sin(uv.x*1.3+uv.y*2.+t*.91+6.*w);
 float streak=smoothstep(.91,.997,lace)*smoothstep(.62,.84,jitter+n*.29);
 col+=streak*vec3(.32,.44,.43)*(1.-smoothstep(0.,110.,d));
 col=mix(col,vec3(.98,.65,.35),skyState.y*.35*pow(1.-max(0.,dot(eye,normal)),2.));
 float caustic=abs(sin(uv.x*2.7+n*4.+t*.4)+cos(uv.y*3.6+w*2.-t*.6));
 col+=vec3(.21,.35,.24)*(1.-smoothstep(.01,.15,caustic))*(1.-smoothstep(.5,5.,depth))*skyState.x;
 col+=foam*vec3(.68,.86,.9)+vec3(1.,.9,.61)*pow(max(0.,dot(ray,normalize(vec3(-.66,.241,-1.)))),420.);
 gl_FragColor=vec4(haze(col,d)*mix(vec3(.36,.46,.68),vec3(1.),skyState.x),1.);}`,
    }),
  )
}

// Paint branch and flower clusters into a local atlas. The camera-facing
// layers retain fine silhouettes without transparent sorting or network I/O.
function atlas() {
  const c = document.createElement('canvas')
  c.width = 1536
  c.height = 512
  const g = c.getContext('2d')!
  function leaf(
    x: number,
    y: number,
    w: number,
    h: number,
    a: number,
    col: string,
  ) {
    g.beginPath()
    g.ellipse(x, y, w, h, a, 0, Math.PI * 2)
    g.fillStyle = col
    g.fill()
  }
  for (let k = 0; k < 2; k++) {
    const pine = k === 1
    g.save()
    g.translate(256 + k * 512, 256)
    for (let i = 0; i < 40; i++) {
      const f = i / 40,
        dx = pine
          ? (rand() - 0.5) * 305 * (1 - f)
          : cos(i * 2.4) * Math.sqrt(rand()) * 162,
        dy = pine ? 167 - f * 365 : sin(i * 2.4) * Math.sqrt(rand()) * 135,
        size = pine ? 20 + 56 * (1 - f) : 52 + 42 * rand()
      for (let j = 0; j < 205; j++) {
        const u = rand() * PI * 2,
          r = Math.sqrt(rand()),
          x = dx + cos(u) * r * size,
          y =
            dy +
            sin(u) * r * size * 0.73 +
            (pine ? abs(cos(u) * r) * size * 0.46 : 0)
        const light = clamp(
          0.68 - y * 0.00138 - x * 0.00053 - 0.28 * r + 0.25 * rand(),
        )
        leaf(
          x,
          y,
          2.2 + rand() * 7,
          1.7 + rand() * 3,
          pine ? (x > 0 ? 0.57 : -0.57) : u + rand(),
          `rgb(${light * 273},${85 + light * 170},${112 + light * 104})`,
        )
      }
    }
    g.restore()
  }
  for (let i = 0; i < 10; i++) {
    const x = 1124 + rand() * 312,
      y = 49 + rand() * 333
    g.strokeStyle = '#769136'
    g.lineWidth = 4
    g.beginPath()
    g.moveTo(1279, 512)
    g.lineTo(x, y)
    g.stroke()
    for (let j = 0; j < 6; j++) {
      const a = (j * PI) / 3
      leaf(x + cos(a) * 18, y + sin(a) * 17, 18, 9, a, '#fffaef')
    }
    leaf(x, y, 10, 10, 0, '#ffbe17')
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
const foliage = atlas()
const trees: number[][] = []
export function crown(
  x: number,
  y: number,
  z: number,
  s: number,
  pine: boolean,
  autumn: boolean,
) {
  const a = rand() * PI * 2
  for (let i = 0; i < (pine ? 1 : 6); i++) {
    const u = a + i * 2.4,
      r = i === 0 || pine ? 0 : 1.61 * s
    const col = new T.Color(
      autumn ? 0xffa427 : pine ? 0x398769 : i ? 0x81b944 : 0xb2d552,
    ).multiplyScalar(0.84 + rand() * 0.42)
    trees.push([
      x + r * sin(u),
      y + s * (pine ? 4.16 : i ? 4 + rand() * 0.8 : 5.62),
      z + r * cos(u),
      s * (pine ? 4.6 : i ? 4.23 : 5.23),
      s * (pine ? 8.55 : 4.5),
      pine ? 1 : 0,
      col.r,
      col.g,
      col.b,
    ])
  }
}
function sprites(data: number[][], flower = false) {
  const g = new T.InstancedBufferGeometry(),
    quad = new T.PlaneGeometry()
  g.setIndex(quad.index)
  g.setAttribute('position', quad.attributes.position)
  g.setAttribute('uv', quad.attributes.uv)
  const centers = new T.InstancedBufferAttribute(
    new Float32Array(data.length * 3),
    3,
  )
  const shape = new T.InstancedBufferAttribute(
    new Float32Array(data.length * 3),
    3,
  )
  const tint = new T.InstancedBufferAttribute(
    new Float32Array(data.length * 3),
    3,
  )
  for (const [i, row] of data.entries()) {
    centers.setXYZ(i, row[0], row[1], row[2])
    shape.setXYZ(i, row[3], row[4], row[5])
    tint.setXYZ(i, row[6], row[7], row[8])
  }
  g.setAttribute('centerAt', centers)
  g.setAttribute('shape', shape)
  g.setAttribute('tint', tint)
  g.instanceCount = data.length
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { ...wind, image: { value: foliage }, hero: playerPos },
      vertexShader: `attribute vec3 centerAt,shape,tint;uniform vec3 hero;uniform float t;varying vec2 v;varying vec3 c;varying float d;
 void main(){
 vec3 p=centerAt; d=length(cameraPosition-p);
 float fade=${flower ? '1.-smoothstep(12.,19.,distance(hero.xz,p.xz))' : 'smoothstep(1.1,3.3,d)'};
 vec3 right=normalize(vec3(viewMatrix[0].x,0.,viewMatrix[2].x));
 vec3 up=${flower ? 'vec3(0.,1.,0.)' : 'normalize(cross(right,normalize(p-cameraPosition)))'};
 p+=right*(position.x*shape.x+.023*shape.y*sin(t*2.+centerAt.x+uv.y)*uv.y)+up*position.y*shape.y;
 v=vec2((uv.x+shape.z)/3.,uv.y);
 c=tint*mix(vec3(.39,.55,.62),vec3(1.44,1.29,.91),smoothstep(.12,.91,uv.y+.24*(.5-uv.x)));
 c*=.92+.11*sin(centerAt.z*.61+centerAt.x*.32);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 if(fade<.1)gl_Position=vec4(2.,2.,2.,1.);
 }`,
      fragmentShader: `uniform vec3 skyState;uniform sampler2D image;varying vec2 v;varying vec3 c;varying float d;
 void main(){
 vec4 f=texture2D(image,v);
 if(f.a<.43)discard;
 gl_FragColor=vec4(mix(f.rgb*c,vec3(.5,.74,.89),1.-exp(-d*(.001+.000013*d)))*mix(vec3(.055,.087,.21),vec3(1.),skyState.x),1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  m.frustumCulled = false
  return m
}
export function canopy() {
  return sprites(trees)
}
export function meadow(scene: T.Scene) {
  const count = 36000
  const g = new T.InstancedBufferGeometry()
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [-0.5, 0, 0, 0.5, 0, 0, -0.28, 0.6, 0, 0.28, 0.6, 0, 0, 1, 0],
      3,
    ),
  )
  g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4])
  const centers = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  const seeds = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  g.setAttribute('centerAt', centers)
  g.setAttribute('shape', seeds)
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { ...wind, hero: playerPos },
      side: T.DoubleSide,
      vertexShader: `attribute vec3 centerAt,shape;uniform float t;uniform vec3 hero;varying vec3 c;
 void main(){
 vec3 p=centerAt;
 float height=position.y;
 float breeze=.39*sin(.45*p.x+.28*p.z+t*1.74)+sin(p.x*.93+p.z*.72+t*2.95)*.24+sin(p.z*2.25+t*3.5)*.069;
 vec2 away=p.xz-hero.xz;float d=length(away);
 float bend=1.-smoothstep(.13,.88,length(p-hero));
 float len=shape.x*(1.-smoothstep(12.,17.,d));
 p.y+=height*len*(1.-bend*.78);
 p.xz+=height*height*len*(vec2(breeze+.23,.12)+shape.yz*.52+bend*away*2.);
 p.xz+=shape.yz*position.x*(.027+len*.052);
 float sun=.48+.32*sin(p.z*.45+.63*p.x)+breeze*.5;
 c=mix(vec3(.023,.094,.048),mix(vec3(.28,.62,.047),vec3(.82,.92,.19),sun),height)*(.87+shape.z*.18);
 c*=mix(vec3(.73,.84,1.),vec3(1.14,1.02,.84),.5+.5*sin(p.x*.27+p.z*.21+t*.18));
 c+=vec3(.14,.13,.027)*height*height*max(0.,breeze);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
      fragmentShader: `uniform vec3 skyState;varying vec3 c;void main(){gl_FragColor=vec4(c*mix(vec3(.13,.18,.36),vec3(1.),skyState.x),1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  m.frustumCulled = false
  scene.add(m)
  const flowers = sprites(
    Array.from({ length: 900 }, () => Array(9).fill(0)),
    true,
  )
  scene.add(flowers)
  const attrs = flowers.geometry.attributes
  let prev = ''
  return (x: number, z: number, level: number) => {
    const X = Math.round(x / 6),
      Z = Math.round(z / 6),
      key = X + ',' + Z + ',' + level
    if (prev === key) return
    prev = key
    let i = 0,
      f = 0
    for (let u = X - 3; u <= X + 3; u++)
      for (let v = Z - 3; v <= Z + 3; v++) {
        seed = u * 81827 + v * 9131 + 101
        for (let j = 0; j < 144; j++) {
          const a = (u + rand() - 0.5) * 6,
            b = (v + rand() - 0.5) * 6,
            h = ground(a, b)
          if (
            h < 0.74 ||
            slope(a, b) > 0.8 ||
            abs(a - trail(b)) < 1.46 ||
            hypot(a, b - 40) < 5.2
          )
            continue
          const len =
            (0.24 + rand() * 0.37) * (0.9 + 0.22 * sin(a * 1.6 + b * 0.7))
          for (let k = 0; k < [2, 4, 5][level]; k++) {
            const angle = rand() * PI * 2
            centers.setXYZ(
              i,
              a + 0.24 * cos(angle),
              h - 0.034,
              b + 0.27 * sin(angle),
            )
            seeds.setXYZ(
              i,
              len * (0.63 + 0.63 * rand()),
              cos(angle),
              sin(angle),
            )
            i++
          }
          if (f < [300, 670, 900][level] && rand() < 0.152) {
            attrs.centerAt.setXYZ(f, a, h + len * 0.58, b)
            attrs.shape.setXYZ(f, len * 1.33, len * 1.5, 2)
            const tone = rand()
            attrs.tint.setXYZ(
              f,
              tone < 0.26 ? 0.56 : 1.2,
              tone < 0.26 ? 0.32 : tone < 0.54 ? 0.66 : 1.2,
              tone < 0.26 ? 1.45 : tone < 0.54 ? 0.04 : 1.12,
            )
            f++
          }
        }
      }
    centers.needsUpdate = seeds.needsUpdate = true
    g.instanceCount = i
    flowers.geometry.instanceCount = f
    attrs.centerAt.needsUpdate =
      attrs.shape.needsUpdate =
      attrs.tint.needsUpdate =
        true
  }
}

// Drifting seeds by day, fireflies at dusk. One draw, no CPU particle updates.
export function motes() {
  const g = new T.BufferGeometry()
  const dots = new Float32Array(192 * 3)
  for (let i = 0; i < dots.length; i++)
    dots[i] = (Math.sin(i * 32.165 + 1.73) * 15893.23) % 1
  g.setAttribute('position', new T.BufferAttribute(dots, 3))
  const m = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms: { ...wind, hero: playerPos },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float t;uniform vec3 hero,skyState;
    varying float brightness;
    void main(){
      vec3 p=position*vec3(14.,3.,14.);
      p.x+=t*.47;p.z+=sin(t*.7+position.z*12.);
      p.xz=hero.xz+mod(p.xz-hero.xz+14.,28.)-14.;
      p.y+=hero.y+2.7+.36*sin(t*1.9+position.y*22.);
      vec4 view=modelViewMatrix*vec4(p,1.);
      brightness=(1.-smoothstep(8.,14.,distance(hero.xz,p.xz)))*smoothstep(1.,4.,-view.z)*(.66+.33*sin(t*2.5+p.x))* (1.-skyState.z);
      gl_PointSize=clamp(65./max(.1,-view.z),1.,14.)*(1.25-.56*skyState.x);
      gl_Position=projectionMatrix*view;
    }`,
      fragmentShader: `uniform vec3 skyState;varying float brightness;
    void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(mix(vec3(.72,1.,.16),vec3(1.,.89,.6),skyState.x),brightness*(exp(-65.*r*r)+.26*exp(-12.*r*r)));
    }`,
    }),
  )
  m.frustumCulled = false
  return m
}
