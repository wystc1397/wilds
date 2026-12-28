const { webkit } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await webkit.launch()
  try {
    const p = await browser.newPage({
      viewport: { width: 932, height: 430 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    })
    const errors = []
    p.on('console', (event) => {
      if (event.type() === 'error') errors.push(event.text().slice(0, 600))
    })
    p.on('pageerror', (err) => errors.push(err.message))
    const wait = (n) => p.waitForTimeout(n)
    const snap = (name) => p.screenshot({ path: '/tmp/w4' + name + '.png' })
    const hp = () =>
      p.locator('#enemy i').evaluate((el) => parseFloat(el.style.width))
    await p.addInitScript(() => localStorage.setItem('windRealm-v03', 'legacy'))
    await p.goto(process.env.WILD_URL || 'http://127.0.0.1:4174/')
    await p.waitForSelector('#loading', { state: 'detached' })
    await wait(450)
    await snap('start')
    await p.keyboard.press('b')
    assert.match(await p.locator('#content').innerText(), /岚 · 流沙旅人/)
    assert.match(await p.locator('#content').innerText(), /树枝棍 · 木盾/)
    await p.tap('footer button:last-child')
    await p.tap('#trial')
    await wait(300)
    await snap('trial')
    await p.tap('#attack')
    assert.equal(await hp(), 100, 'No damage during wind-up')
    await wait(300)
    await p.tap('#attack')
    await wait(450)
    await p.tap('#attack')
    await wait(205)
    await snap('contact')
    await wait(970)
    const result = await hp()
    console.log('Three cuts', result)
    assert.ok(Math.abs(result - 71.42857) < 0.02)
    await p.tap('#trial')
    await wait(350)
    await p.keyboard.down('j')
    await wait(1480)
    await p.keyboard.up('j')
    await wait(380)
    console.log('Charge', await hp())
    assert.ok((await hp()) <= 72)
    await p.tap('#pause')
    const settings = p.getByRole('button', { name: /画质/ })
    await settings.click()
    assert.match(await settings.innerText(), /高清/)
    await p.tap('footer button:last-child')
    await wait(150)
    await p.tap('#trial')
    await p.keyboard.down('j')
    await wait(3250)
    await p.keyboard.up('j')
    await p.tap('#pause')
    console.log(await p.locator('#content').innerText())
    assert.equal(
      await p.evaluate(() => localStorage.getItem('windRealm-v03')),
      'legacy',
    )
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
