const { webkit } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await webkit.launch()
  try {
    const p = await browser.newPage({
      viewport: { width: 852, height: 393 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    })
    const errors = []
    p.setDefaultTimeout(12000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-500))
    })
    const url = process.env.WILD_URL || 'http://127.0.0.1:4212/'
    const ready = async () => {
      await p.waitForSelector('#loading', { state: 'detached' })
      await p.waitForTimeout(300)
    }
    const btn = (name) => p.getByRole('button', { name, exact: true }).click()
    const shot = async (name) => {
      await p.waitForTimeout(300)
      await p.screenshot({
        path: 'screenshots/v12/' + name + '.jpg',
        quality: 91,
      })
    }
    await p.goto(url)
    await ready()
    await p.tap('#pause')
    await btn('实景拍照')
    await shot('full')
    await btn('特写')
    await shot('face')
    const [download] = await Promise.all([
      p.waitForEvent('download'),
      btn('保存照片'),
    ])
    assert.ok(require('fs').statSync(await download.path()).size > 10000)
    await btn('返回游戏')
    await p.waitForTimeout(300)
    assert.equal(await p.locator('dialog').isVisible(), false)
    console.log('Photo OK')
    await p.tap('#trial')
    // React in-page on the first highlighted frame, avoiding transport delay inside 240 ms.
    await p.waitForFunction(() => {
      if (!document.querySelector('#dodge.timing')) return false
      for (const type of ['keydown', 'keyup'])
        window.dispatchEvent(new KeyboardEvent(type, { code: 'ShiftLeft' }))
      return true
    })
    await p.waitForSelector('#attack.timing', { timeout: 1800 })
    await p.keyboard.press('j')
    await shot('evade')
    await p.waitForFunction(
      () => document.querySelector('#hits').textContent.includes('−4'),
      null,
      { timeout: 2800 },
    )
    await shot('counter')
    console.log('Dodge counter OK')
    const save = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem('windRealm-v050')))
    await p.addInitScript(() => {
      const next = sessionStorage.getItem('seed')
      if (next) {
        localStorage.setItem('windRealm-v050', next)
        sessionStorage.removeItem('seed')
      }
    })
    const seed = async (data) => {
      await p.evaluate(
        (d) => sessionStorage.setItem('seed', JSON.stringify(d)),
        data,
      )
      await p.reload()
      await ready()
    }
    await seed({ x: 0, z: 84.95 })
    await p.tap('#map')
    await btn('风庭遗迹')
    await btn('前往风庭')
    await shot('ruins')
    assert.equal((await save()).x, 20)
    let count = 0
    for (const [x, z] of [
      [14, 112],
      [28, 104],
      [16, 98],
    ]) {
      await seed({ ...(await save()), x, z })
      await p.tap('#take')
      assert.equal((await save()).seals.length, ++count)
    }
    console.log('Seals OK')
    await seed({ ...(await save()), x: 22, z: 100 })
    await p.tap('#take')
    await shot('flight')
    const gate = (n) =>
      p
        .locator('#quest span')
        .filter({ hasText: '剩余 ' + n })
        .waitFor()
    await gate(7)
    await p.keyboard.down('d')
    await p.waitForTimeout(430)
    await p.keyboard.up('d')
    await gate(6)
    await p.keyboard.down('a')
    await p.waitForTimeout(430)
    await p.keyboard.up('a')
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('windRealm-v050')).feathers > 0,
      null,
      { timeout: 24000 },
    )
    const result = await save()
    console.log(result)
    assert.equal(result.ore, 3)
    await p.reload()
    await ready()
    await p.tap('#map')
    await btn('风庭遗迹')
    assert.match(await p.innerText('#content'), /最高纪录.*[6-9]\/9/)
    await btn('挑战拾风羽')
    await p.waitForTimeout(500)
    await p.tap('#jumpBtn')
    await p.waitForTimeout(350)
    assert.match(await p.innerText('#notice'), /中止/)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
