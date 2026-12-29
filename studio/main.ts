import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { combatants, fighter } from '../fighter'
import { shade, timeOfDay } from './light'
const $ = (id: string) => document.getElementById(id)!
async function main() {
  const canvas = $('view') as HTMLCanvasElement
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  const world = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 30)
  const [[knight], lan] = await Promise.all([
    combatants,
    new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync(new URL('./Lan.glb', import.meta.url).href),
  ])
  lan.scene.userData.studio = true
  const hero = fighter(knight, knight.animations, lan.scene)
  world.add(hero.root, new T.HemisphereLight(0xfff3de, 0x94b4cf, 2))
  shade(hero.root, lan.scene)
  const floor = document.createElement('canvas')
  floor.width = floor.height = 256
  const ctx = floor.getContext('2d')!,
    gradient = ctx.createRadialGradient(128, 128, 12, 128, 128, 127)
  gradient.addColorStop(0, '#13221dfc')
  gradient.addColorStop(0.5, '#13221da8')
  gradient.addColorStop(1, '#13221d00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 256, 256)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.55, 0.21),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(floor),
      transparent: true,
      depthWrite: false,
    }),
  )
  shadow.position.set(-0.08, 0.008, -0.42)
  world.add(shadow)
  const feet = ['footl', 'footr'].map((name) => {
    const spot = shadow.clone()
    spot.material = shadow.material.clone()
    spot.scale.set(0.31, 0.49, 1)
    world.add(spot)
    return { spot, foot: hero.obj(name) }
  })
  const seeds = new T.BufferGeometry(),
    dust = new Float32Array(300)
  for (let i = 0; i < dust.length; i += 3) {
    dust[i] = Math.random() * 9 - 4.5
    dust[i + 1] = Math.random() * 3
    dust[i + 2] = -0.85 - Math.random()
  }
  seeds.setAttribute('position', new T.BufferAttribute(dust, 3))
  const motes = new T.Points(
    seeds,
    new T.PointsMaterial({
      color: 0xfff6c4,
      size: 2,
      transparent: true,
      opacity: 0.83,
    }),
  )
  world.add(motes)
  let angle = -0.42,
    zoom = 1,
    motion = 0,
    lens = 0,
    t = 0,
    playing = true
  function controls(id: string, fn: (n: number) => void) {
    const buttons = Array.from($(id).querySelectorAll('button'))
    buttons.forEach(
      (b, i) =>
        (b.onclick = () => {
          buttons.forEach((c) =>
            c.setAttribute('aria-pressed', String(b === c)),
          )
          fn(i)
        }),
    )
    buttons[0].click()
  }
  controls('light', (i) => {
    timeOfDay(i)
    $('tone').style.background = ['transparent', '#f68c4970', '#0a184999'][i]
    $('land').style.filter =
      ['', 'sepia(.55) brightness(.85)', 'grayscale(.5) brightness(.52)'][i] +
      (lens ? ' blur(5px)' : '')
  })
  controls('lens', (i) => {
    lens = i
    zoom = 1
    $('land').style.transform = i ? 'scale(1.15)' : 'none'
    $('light').querySelector<HTMLButtonElement>('[aria-pressed=true]')!.click()
  })
  controls('motion', (i) => {
    motion = i
    t = 0
    playing = true
    $('pause').textContent = '暂停'
  })
  $('pause').onclick = () => {
    playing = !playing
    $('pause').textContent = playing ? '暂停' : '播放'
  }
  $('reset').onclick = () => {
    angle = -0.42
    document
      .querySelectorAll<HTMLButtonElement>('nav button:first-child')
      .forEach((b) => b.click())
  }
  const pts = new Map<number, T.Vector2>()
  const distance = () => {
    const [a, b] = pts.values()
    return a.distanceTo(b)
  }
  const scale = (n: number) => (zoom = T.MathUtils.clamp(zoom * n, 0.68, 2.8))
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pts.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
  }
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      (e) => pts.delete(e.pointerId)
  canvas.onpointermove = (e) => {
    const v = pts.get(e.pointerId)
    if (!v) return
    const old = pts.size === 2 ? distance() : 0
    if (pts.size === 1)
      angle += ((e.clientX - v.x) * 6) / Math.min(innerWidth, innerHeight)
    v.set(e.clientX, e.clientY)
    if (old > 0) scale(distance() / old)
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    scale(Math.exp(-e.deltaY * 0.0015))
  }
  function size() {
    renderer.setPixelRatio(
      Math.min(
        2,
        devicePixelRatio,
        Math.sqrt(3500000 / (innerWidth * innerHeight)),
      ),
    )
    renderer.setSize(innerWidth, innerHeight, false)
  }
  window.addEventListener('resize', size)
  size()
  let last = performance.now(),
    span = 2.65,
    center = 1.03
  // Direct the prop axes in character space so the shield clears the hem.
  const bindSword = hero.sword.quaternion.clone(),
    q = new T.Quaternion()
  const staff = new T.Vector3(-0.27, -0.49, 0.81).normalize()
  const shield = new T.Vector3(0.89, 0, 0.46).normalize()
  const up = new T.Vector3(0, 1, 0),
    front = new T.Vector3(0, 0, 1)
  const gear = hero.gear!,
    target = new T.Vector3()
  gear.wings.visible = false
  function frame(now: number) {
    const delta = Math.min(0.05, (now - last) / 1000)
    last = now
    if (playing) {
      const dt = delta
      t += dt
      const aim = motion === 4,
        attack = motion === 3,
        pace = motion === 2 ? 1 : motion === 1 ? 0.54 : 0
      const cycle = t % 2.6,
        draw =
          0.237 +
          0.41 *
            T.MathUtils.smoothstep(cycle, 0.26, 1.44) *
            (1 - T.MathUtils.smoothstep(cycle, 1.91, 1.99))
      hero.sword.quaternion.copy(bindSword)
      hero.shield.rotation.set(0, -0.34, 0)
      hero.express!(attack || aim ? 'focus' : motion === 2 ? 'run' : 'smile')
      hero.pose(
        dt,
        [
          'Idle',
          'Walking_A',
          'Running_A',
          '1H_Melee_Attack_Slice_Horizontal',
          'Idle',
        ][motion],
        1,
        attack ? Math.min(1, (t % 1.58) / 1.08) : undefined,
      )
      hero.sword.visible = hero.shield.visible = !pace && !aim
      gear.bow.visible = aim
      if (aim) gear.pull(draw, cycle < 1.94 || cycle > 2.46, 0)
      hero.travel!(
        dt,
        pace,
        !!pace,
        !attack && !aim,
        aim ? gear.bow : null,
        draw,
        false,
        false,
        t * 7,
      )
      if (motion === 0) {
        const left = hero.obj('upperarml'),
          right = hero.obj('upperarmr')
        left.quaternion.premultiply(q.setFromAxisAngle(front, 0.24))
        right.quaternion.premultiply(q.setFromAxisAngle(front, -0.13))
        for (const [prop, axis, direction] of [
          [hero.sword, up, staff],
          [hero.shield, front, shield],
        ] as const) {
          prop
            .parent!.getWorldQuaternion(q)
            .invert()
            .multiply(hero.root.quaternion)
          prop.quaternion.setFromUnitVectors(axis, direction).premultiply(q)
        }
      }
      motes.position.set(
        0.38 * Math.sin(t * 0.44),
        0.14 * Math.sin(t * 0.87),
        0,
      )
    }
    hero.root.rotation.y = angle
    for (const { spot, foot } of feet) {
      foot.getWorldPosition(target)
      spot.position.set(target.x, 0.019, -0.41)
      spot.material.opacity = 1 - T.MathUtils.smoothstep(target.y, 0.15, 0.41)
    }

    const ratio = innerWidth / innerHeight,
      portrait = ratio < 0.8
    const head = hero.obj('head')
    head.getWorldPosition(target)
    const ease = 1 - Math.exp(-delta * 13)
    const height =
      [
        Math.max(
          motion === 4 ? 3.27 : innerHeight < 580 ? 2.97 : 2.76,
          (motion >= 3 ? 2.34 : 1.92) / ratio,
        ),
        Math.max(0.91, 0.81 / ratio),
        Math.max(1.35, 1.25 / ratio),
      ][lens] / zoom
    span += (height - span) * ease
    center +=
      ([motion === 4 ? 1.13 : 0.96, target.y + 0.16, 1.09][lens] -
        (portrait ? 0.04 : 0) -
        center) *
      ease
    cam.left = (-span * ratio) / 2
    cam.right = -cam.left
    cam.top = span * 0.5
    cam.bottom = -cam.top
    cam.position.set(
      lens === 1
        ? target.x
        : portrait && motion === 0 && lens === 0
          ? -0.12
          : 0,
      center,
      6,
    )
    cam.updateProjectionMatrix()
    hero.updateSkin!()
    renderer.render(world, cam)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  $('loading').remove()
}
main().catch((e) => {
  $('loading').textContent = '载入失败，请检查 WebGL 支持并刷新'
  console.error(e)
})
