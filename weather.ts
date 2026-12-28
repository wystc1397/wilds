import * as T from 'three'
import { scene, sun, ambient } from './art'
import { skyState } from './landscape'
import { smooth, clamp } from './terrain'

const fog = scene.fog as T.FogExp2
const day = new T.Color(0xb5d9f0),
  dusk = new T.Color(0xe9a179),
  night = new T.Color(0x374771),
  cloud = new T.Color(0x849caf)
const warm = new T.Color(0xffeac2),
  cool = new T.Color(0xaabbff),
  sunset = new T.Color(0xff9667)
const drops = new Float32Array(300 * 6)
for (let j = 0; j < drops.length; j += 6) {
  const x = Math.random() * 26 - 13,
    z = Math.random() * 26 - 13,
    y = Math.random() * 18
  drops.set([x, y, z, x - 0.09, y + 0.58, z], j)
}
const geo = new T.BufferGeometry()
const attr = new T.BufferAttribute(drops, 3).setUsage(T.DynamicDrawUsage)
geo.setAttribute('position', attr)
const rain = new T.LineSegments(
  geo,
  new T.LineBasicMaterial({
    transparent: true,
    color: 0xc9edff,
    depthWrite: false,
  }),
)
rain.frustumCulled = false
scene.add(rain)

export function climate(clock: number, z: number, y: number) {
  const hour = (clock / 30) % 24
  const sunlight = Math.cos(((hour - 12) * Math.PI) / 12)
  const rain =
    smooth(clamp((1.1 - Math.abs(hour - 15)) * 3)) +
    smooth(clamp((1.35 - Math.abs(hour - 2)) * 3))
  const temp =
    20 +
    6 * sunlight -
    Math.max(0, y - 22) * 0.54 +
    smooth(clamp((-z - 115) / 50)) * 21 -
    rain * 5
  return { temp: Math.round(temp), rain }
}
export function weather(
  seconds: number,
  x: number,
  y: number,
  z: number,
  dt: number,
) {
  const hour = (seconds / 30) % 24
  const light = smooth((Math.cos(((hour - 12) * Math.PI) / 12) + 0.27) * 2.25)
  const gold = 4 * light * (1 - light)
  const wet = climate(seconds, z, y).rain
  skyState.value.set(light, gold, wet)
  sun.color.copy(cool).lerp(warm, light).lerp(sunset, gold)
  sun.intensity = (0.36 + light * 2.42) * (1 - 0.57 * wet)
  ambient.intensity = 0.68 + 0.86 * light
  ambient.color.copy(cool).lerp(day, light)
  fog.color
    .copy(night)
    .lerp(day, light)
    .lerp(dusk, gold * 0.75)
    .lerp(cloud, wet * 0.6)
  fog.density = 0.0038 + wet * 0.003
  rain.visible = wet > 0.01
  if (rain.visible) {
    rain.position.set(x, y - 5, z)
    rain.material.opacity = wet * 0.45
    for (let i = 1; i < drops.length; i += 6) {
      drops[i] = (drops[i] + 18 - dt * 21) % 18
      drops[i + 3] = drops[i] + 0.58
    }
    attr.needsUpdate = true
  }
}
export function forecast(seconds: number) {
  const minutes = Math.floor(seconds * 2) % 1440
  return (
    [Math.floor(minutes / 60), minutes % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':') +
    '　' +
    (skyState.value.z > 0.1
      ? '阵雨'
      : skyState.value.y > 0.5
        ? '霞光'
        : skyState.value.x < 0.5
          ? '星夜'
          : '晴空')
  )
}
