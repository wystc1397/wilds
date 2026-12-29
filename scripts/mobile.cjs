// Short WebKit frame-time samples, not an iPhone hardware benchmark.
const { webkit } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await webkit.launch()
  try {
    const p = await browser.newPage({
      // Exercise network failure independently of the service worker's cached KTX2.
      serviceWorkers: 'block',
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 3,
      viewport: { width: 852, height: 393 },
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 140))
    })
    const url = process.env.WILD_URL || 'http://127.0.0.1:4198/'
    const ready = () =>
      p.waitForSelector('#quest span:not(:empty)', { timeout: 13000 })
    await p.goto(url)
    await ready()
    for (const mode of ['均衡', '高清', '流畅']) {
      await p.keyboard.down('ArrowRight')
      const result = await p.evaluate(
        () =>
          new Promise((resolve) => {
            const sessions = []
            let prev = performance.now()
            const start = prev
            function sample(now) {
              if (prev > start + 300) sessions.push(now - prev)
              prev = now
              if (now - start < 4400) return requestAnimationFrame(sample)
              sessions.sort((a, b) => a - b)
              resolve({
                fps: Math.round(
                  (1000 * sessions.length) /
                    sessions.reduce((a, b) => a + b, 0),
                ),
                p95: sessions[Math.floor(0.95 * sessions.length)].toFixed(1),
                width: document.querySelector('#screen').width,
              })
            }
            requestAnimationFrame(sample)
          }),
      )
      await p.keyboard.up('ArrowRight')
      await p.tap('#pause')
      const settings = p.getByRole('button', { name: /画质/ })
      assert.ok((await settings.innerText()).includes(mode))
      const line = (await p.innerText('#content')).split('\n').at(-1)
      console.log(mode, line, result)
      assert.match(line, /KTX2/)
      await settings.click()
      await p.tap('footer button:last-child')
    }
    assert.deepEqual(errors, [])
    await p.route('**/*.ktx2', (route) => route.abort())
    await p.reload()
    await ready()
    await p.tap('#pause')
    assert.match(await p.innerText('#content'), /JPG/)
    assert.match(
      await p.getByRole('button', { name: /画质/ }).innerText(),
      /均衡/,
    )
    console.log('JPG fallback and saved settings OK')
  } finally {
    await browser.close()
  }
})()
