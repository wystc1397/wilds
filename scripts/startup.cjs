// Test the built site with real WebKit and an isolated save.
const { webkit } = require('playwright')
const { preview } = require('vite')
const assert = require('node:assert/strict')
;(async () => {
  let slow = false
  let slowRequests = 0
  const server = await preview({
    plugins: [
      {
        name: 'slow-model',
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            if (!slow || !req.url.includes('/rig/Knight.glb')) return next()
            slowRequests++
            const file = require('node:fs').readFileSync(
              'dist/rig/Knight.glb.bin',
            )
            res.writeHead(200, {
              'Content-Type': 'application/octet-stream',
              'Content-Length': file.length,
            })
            res.write(file.subarray(0, 65536))
            setTimeout(() => res.write(file.subarray(65536, 131072)), 5500)
            setTimeout(() => res.end(file.subarray(131072)), 11500)
          })
        },
      },
    ],
    preview: { host: '127.0.0.1', port: 4393, strictPort: true },
  })
  const url = server.resolvedUrls.local[0]
  const browser = await webkit.launch()
  try {
    const p = await browser.newPage({
      viewport: { width: 852, height: 393 },
      serviceWorkers: 'block',
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    })
    const ready = async () => {
      await p.waitForSelector('#loading', { state: 'detached', timeout: 30000 })
      await p.tap('#pause')
      return p.innerText('#content')
    }
    const start = async () => p.goto(url, { waitUntil: 'commit' })
    let attempts = 0
    await p.route('**/Knight.glb*', (r) => {
      if (++attempts === 1) return
      return r.continue()
    })
    await start()
    await p.waitForSelector('#recovery', { timeout: 16000 })
    assert.match(await p.innerText('#loading output'), /动作骨架/)
    assert.match(await ready(), /精细角色/)
    assert.equal(attempts, 2)
    console.log('stalled rig recovered')
    await p.unrouteAll({ behavior: 'ignoreErrors' })
    await p.route('**/Lan100.glb*', (r) => r.abort())
    await p.route('**/world/*', (r) => r.abort())
    await start()
    assert.match(await ready(), /轻量角色.*基础纹理/)
    console.log('fallback hero and terrain OK')
    await p.unrouteAll()
    await p.route('**/Rogue.glb*', (r) => r.abort())
    await start()
    await p.waitForSelector('#bootError:not(:empty)')
    assert.match(await p.innerText('#bootError'), /Rogue/)
    await p.evaluate(() => localStorage.setItem('wilds.graphics', '2'))
    await p.unrouteAll()
    await p.tap('#safe')
    await p.waitForURL('**/*safe=1', { waitUntil: 'commit' })
    assert.match(await ready(), /兼容模式.*轻量角色.*JPG/)
    assert.equal(
      await p.evaluate(() => localStorage.getItem('wilds.graphics')),
      '2',
    )
    console.log('error recovery and safe mode OK')
    await p.route('**/assets/index-*.js', (r) => r.abort())
    await start()
    await p.waitForSelector('#bootError:not(:empty)', { timeout: 6000 })
    await p.unrouteAll()
    await p.tap('#retry')
    await p.waitForURL('**/*retry=*', { waitUntil: 'commit' })
    assert.match(await ready(), /精细角色/)
    console.log('script failure and retry OK')
    slow = true
    await p.route('**/Knight.glb*', (r) => r.continue())
    await start()
    await p.waitForSelector('#recovery', { timeout: 12000 })
    assert.match(await p.innerText('#loading output'), /KB/)
    assert.match(await ready(), /精细角色/)
    assert.equal(slowRequests, 1)
    console.log('slow stream preserved without restarting')
  } finally {
    await browser.close()
    await server.close()
  }
})()
