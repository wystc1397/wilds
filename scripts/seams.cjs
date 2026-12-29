// Run with node scripts/seams.cjs. Project the bone centerlines onto a
// transparent canvas so holes can be detected independently of costume color.
const { webkit } = require('playwright')
const { createServer } = require('vite')
const assert = require('node:assert/strict')
;(async () => {
  const server = await createServer({ server: { host: '127.0.0.1', port: 0 } })
  await server.listen()
  let browser
  try {
    browser = await webkit.launch()
    const page = await browser.newPage()
    await page.route('**/seams.html', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }),
    )
    await page.goto(server.resolvedUrls.local[0] + 'seams.html')
    const result = await page.evaluate(async () => {
      const T = await import('/node_modules/three/build/three.module.js')
      const { fighter, combatants } = await import('/fighter.ts')
      const [g, , lan] = await combatants,
        player = fighter(g, g.animations, lan.scene)
      player.gear.bow.visible = player.gear.wings.visible = false
      player.sword.visible = player.shield.visible = false
      const scene = new T.Scene()
      scene.add(player.root)
      const canvas = document.querySelector('canvas')
      const r = new T.WebGLRenderer({ canvas, alpha: true })
      const size = 384
      r.setSize(size, size)
      const gl = r.getContext(),
        data = new Uint8Array(size * size * 4)
      const camera = new T.OrthographicCamera(-1.4, 1.4, 1.4, -1.4, 0.01, 20)
      const gaps = [],
        point = new T.Vector3()
      let frames = 0
      const lines = [
        ['hips', 'spine'],
        ['spine', 'chest'],
        ['chest', 'head'],
        ['upperarml', 'lowerarml'],
        ['upperarmr', 'lowerarmr'],
        ['lowerarml', 'wristl'],
        ['lowerarmr', 'wristr'],
        ['upperlegl', 'lowerlegl'],
        ['upperlegr', 'lowerlegr'],
        ['lowerlegl', 'footl'],
        ['lowerlegr', 'footr'],
        ['wristl', 'handl'],
        ['wristr', 'handr'],
      ]
      for (const name of [
        'Idle',
        'Running_A',
        'Running_B',
        'Gliding',
        'Jump_Idle',
        'Dodge_Forward',
        'Blocking',
        '1H_Melee_Attack_Slice_Horizontal',
        '1H_Melee_Attack_Chop',
        '2H_Melee_Attack_Spin',
      ]) {
        for (let step = 0; step < 10; step++) {
          const clip = name === 'Gliding' ? 'Jump_Idle' : name
          player.pose(0.12, clip, 1, step / 10)
          player.pose(0.016, clip, 1, step / 10)
          if (
            name.startsWith('Running') ||
            name === 'Gliding' ||
            name === 'Idle'
          )
            player.travel(
              0.12,
              name === 'Idle' ? 0 : 1,
              true,
              true,
              null,
              0,
              false,
              name === 'Gliding',
              step,
            )
          player.updateSkin()
          const center = player.obj('spine').getWorldPosition(new T.Vector3())
          for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
            camera.position
              .set(Math.sin(angle) * 4, 0.25, Math.cos(angle) * 4)
              .add(center)
            camera.lookAt(center)
            r.render(scene, camera)
            gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, data)
            frames++
            for (const [a, b] of lines) {
              const start = player.obj(a).getWorldPosition(new T.Vector3())
              const end = player.obj(b).getWorldPosition(new T.Vector3())
              for (let j = 1; j < 20; j++) {
                point.lerpVectors(start, end, j / 20).project(camera)
                const x = Math.floor(((point.x + 1) * size) / 2),
                  y = Math.floor(((point.y + 1) * size) / 2)
                if (!data[(x + y * size) * 4 + 3]) {
                  gaps.push({ name, step, angle, a, b, j })
                  break
                }
              }
            }
          }
        }
      }
      return { frames, failures: gaps.length, examples: gaps.slice(0, 4) }
    })
    console.log(result)
    assert.equal(result.failures, 0)
  } finally {
    await browser?.close()
    await server.close()
  }
})()
