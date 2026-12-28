const { webkit } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await webkit.launch()
  try {
    const p = await browser.newPage({
      viewport: { width: 932, height: 430 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    const url = process.env.WILD_URL || 'http://127.0.0.1:4195/'
    const wait = (n) => p.waitForTimeout(n)
    const ready = async () => {
      await p.waitForSelector('#loading', { state: 'detached' })
      await wait(350)
    }
    const hp = () =>
      p.locator('#enemy i').evaluate((e) => parseFloat(e.style.width))
    const snap = (name) =>
      p.screenshot({ path: '/tmp/v51-' + name + '.jpg', quality: 92 })
    await p.addInitScript(() => {
      // Seed after the previous page's pagehide autosave.
      const preset = sessionStorage.getItem('preset')
      if (preset === 'legacy') {
        localStorage.removeItem('windRealm-v050')
        localStorage.removeItem('windRealm-v042')
      } else if (preset === 'current') {
        localStorage.setItem(
          'windRealm-v050',
          JSON.stringify({ x: 0, z: 84.95, power: 1 }),
        )
      } else if (!localStorage.length) {
        localStorage.setItem(
          'windRealm-v03',
          JSON.stringify({ x: 0, z: 84.95, power: 2 }),
        )
        localStorage.setItem(
          'windRealm-v042',
          JSON.stringify({ x: 0, z: 84.95, power: 3 }),
        )
      }
    })
    await p.goto(url)
    await ready()
    assert.match(await p.title(), /0\.1[2-8]\.0/)
    const saved = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem('windRealm-v050')))
    assert.equal((await saved()).power, 3)
    await p.evaluate(() => sessionStorage.setItem('preset', 'legacy'))
    await p.reload()
    await ready()
    assert.equal((await saved()).power, 2)
    await p.evaluate(() => sessionStorage.setItem('preset', 'current'))
    await p.reload()
    await ready()
    assert.equal((await saved()).power, 1)
    await snap('back')
    await p.tap('#switch')
    await wait(450)
    const btn = await p.locator('#attack').boundingBox()
    const x = btn.x + btn.width / 2,
      y = btn.y + btn.height / 2
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 24, y - 42, { steps: 6 })
    await p.waitForSelector('#aim.full', { timeout: 3000 })
    await snap('aim')
    await p.mouse.up()
    await wait(370)
    await p.tap('#trial')
    await wait(300)
    await p.tap('#switch')
    await wait(480)
    await p.tap('#attack')
    await wait(430)
    const quick = await hp()
    assert.ok(quick > 92 && quick < 93, 'Quick shot ' + quick)
    await p.tap('#trial')
    await wait(360)
    await p.tap('#switch')
    await wait(390)
    await p.keyboard.down('j')
    await p.waitForSelector('#aim.full', { timeout: 3000 })
    assert.equal(await hp(), 100)
    await p.keyboard.up('j')
    await wait(400)
    const charged = await hp()
    assert.ok(charged > 85 && charged < 86, 'Charged shot ' + charged)
    await p.tap('#trial')
    await wait(300)
    await p.tap('#switch')
    await wait(280)
    await p.keyboard.down('j')
    await wait(320)
    await p.tap('#dodge')
    await p.keyboard.up('j')
    await wait(490)
    assert.equal(await hp(), 100)
    await p.tap('#pause')
    const assist = p.getByRole('button', { name: /辅助瞄准/ })
    await assist.click()
    assert.match(await assist.innerText(), /关闭/)
    await p.tap('footer button:last-child')
    assert.deepEqual(errors, [])
    console.log(
      'Save priority, fast / charged / cancelled shots, aim controls OK',
      quick,
      charged,
    )
  } finally {
    await browser.close()
  }
})()
