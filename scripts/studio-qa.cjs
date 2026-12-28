const { webkit } = require('playwright')
;(async () => {
  require('node:fs').mkdirSync('screenshots/studio', { recursive: true })
  const b = await webkit.launch()
  try {
    const errors = []
    const p = await b.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1.25,
    })
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    p.on('pageerror', (e) => errors.push(String(e)))
    await p.goto('http://localhost:4199/studio.html')
    await p.waitForSelector('#loading', { state: 'detached', timeout: 5000 })
    async function shot(id) {
      await p.waitForTimeout(750)
      await p.screenshot({ path: 'screenshots/studio/' + id + '.png' })
      console.log(id)
    }
    const click = async (text) =>
      p.getByText(text, { exact: true }).click({ timeout: 2000 })
    await shot('full')
    await click('面部')
    await shot('face')
    await click('衣装')
    await shot('coat')
    await click('全身')
    await click('落日')
    await click('射箭')
    await shot('bow')
    await p.setViewportSize({ width: 844, height: 390 })
    await click('月夜')
    await click('奔跑')
    await shot('run')
    await click('挥击')
    await shot('attack')
    await click('复位')
    await p.setViewportSize({ width: 390, height: 844 })
    await shot('mobile')
    await click('行走')
    await click('暂停')
    await p.mouse.move(200, 400)
    await p.mouse.down()
    await p.mouse.move(390, 400)
    await p.mouse.up()
    await shot('back')
    if (errors.length) throw Error(errors.join(' '))
  } finally {
    await b.close()
  }
})()
