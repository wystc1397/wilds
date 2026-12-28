// Render a contact sheet of all retargeted actions, without attachments.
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
      const grid = document.createElement('canvas')
      grid.width = 8 * 190
      grid.height = 5 * 208
      const c = grid.getContext('2d')
      c.fillStyle = '#9cb3ba'
      c.fillRect(0, 0, grid.width, grid.height)
      c.fillStyle = '#182e34'
      c.textAlign = 'center'
      c.font = '12px sans-serif'
      for (const [i, clip] of g.animations.entries()) {
        const left = (i % 8) * 190,
          top = Math.floor(i / 8) * 208
        const start = player.obj('handr').getWorldPosition(new T.Vector3())
        for (let f = 0; f < 10; f++) {
          player.pose(0.05, clip.name, 1, f / 10)
          player.root.updateMatrixWorld(true)
          if (f === 3) {
            const center = player.obj('spine').getWorldPosition(new T.Vector3())
            center.y += 0.18
            camera.position.set(2, 0.3, 4).add(center)
            camera.lookAt(center)
            r.render(scene, camera)
            gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, data)
            if (!data.some((v, k) => k % 4 === 3 && v > 0))
              throw Error(clip.name + ' failed to render')
            c.drawImage(canvas, left, top, 190, 190)
            c.fillText(clip.name, left + 95, top + 192, 182)
          }
        }
        const end = player.obj('handr').getWorldPosition(new T.Vector3())
        if (!Number.isFinite(start.distanceTo(end)))
          throw Error('Invalid pose ' + clip.name)
      }
      return {
        clips: g.animations.length,
        grid: grid.toDataURL().split(',')[1],
      }
    })
    assert.equal(result.clips, 40)
    console.log(result.clips, 'clips rendered')
    require('fs').writeFileSync(
      'screenshots/v09/poses.png',
      Buffer.from(result.grid, 'base64'),
    )
  } finally {
    await browser?.close()
    await server.close()
  }
})()
