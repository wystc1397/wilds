const { webkit, chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const web = process.argv[2] !== 'chrome'
  const browser = await (web ? webkit : chromium).launch(
    web ? {} : { channel: 'chrome', args: ['--enable-unsafe-swiftshader'] },
  )
  try {
    const p = await browser.newPage({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    const wait = (n) => p.waitForTimeout(n)
    const msg = () => p.locator('#hint').innerText()
    const snap = (name) => p.screenshot({ path: '/tmp/' + name + '.png' })
    const seed = async (x, z, other = {}) => {
      await p.evaluate(
        (data) => sessionStorage.setItem('next', JSON.stringify(data)),
        { x, z, ...other },
      )
      await p.reload()
      await p.waitForSelector('#quest span:not(:empty)')
      await wait(250)
    }
    const stats = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem('windRealm-v050')))
    await p.addInitScript(() => {
      const data = sessionStorage.getItem('next')
      if (data) {
        localStorage.setItem('windRealm-v050', data)
        sessionStorage.removeItem('next')
      }
    })
    await p.goto(process.env.WILD_URL || 'http://127.0.0.1:4195/')
    await p.waitForSelector('#quest span:not(:empty)')
    await wait(900)
    await snap('windrise')
    const fps = await p.evaluate(async () => {
      const samples = []
      let prev = performance.now(),
        start = prev
      while (prev - start < 2200) {
        const time = await new Promise(requestAnimationFrame)
        samples.push(time - prev)
        prev = time
      }
      return {
        fps: Math.round((samples.length * 1000) / (prev - start)),
        renderWidth: document.getElementById('screen').width,
      }
    })
    console.log('WebGL', fps)
    await p.tap('#jumpBtn')
    await wait(160)
    await p.tap('#jumpBtn')
    await wait(1200)
    console.log('flight', await msg())
    assert.match(await msg(), /收翼/)
    await snap('gliding')
    await p.tap('#map')
    await p.waitForSelector('dialog[open]')
    await p.tap('footer button:last-child')
    await seed(0, 75)
    await p.keyboard.down('s')
    await wait(1850)
    console.log('cliff', await msg())
    await snap('climbing')
    assert.match(await msg(), /攀爬/)
    await p.keyboard.up('s')
    await p.tap('#bagBtn')
    await p.tap('footer button:last-child')
    await seed(0, 84.95)
    const stick = await p.locator('#stick').boundingBox()
    await p.mouse.move(
      stick.x + stick.width * 0.5,
      stick.y + stick.height * 0.5,
    )
    await p.mouse.down()
    await p.mouse.move(stick.x + stick.width * 0.5, stick.y + 5)
    await wait(660)
    await p.mouse.up()
    assert.match(await msg(), /展.*翼/)
    await p.tap('#jumpBtn')
    await wait(300)
    assert.match(await msg(), /收翼/)
    await seed(0, 84.95)
    await p.keyboard.down('w')
    await wait(2450)
    await p.keyboard.up('w')
    const injury = await p.locator('#hearts path[fill]').count()
    console.log('fall', injury)
    assert.ok(injury > 0)
    await seed(-80, 0)
    console.log('water', await msg())
    assert.match(await msg(), /游泳/)
    await seed(2.79, 85.1)
    await p.tap('#take')
    assert.equal((await stats()).power, 2)
    await seed(22, 14, { power: 2 })
    await p.tap('#switch')
    await p.tap('#attack')
    await wait(1150)
    const hp = await p
      .locator('#enemy i')
      .evaluate((el) => parseFloat(el.style.width))
    console.log('bow', hp)
    assert.ok(hp < 100)
    await seed(22, -19.4)
    await p.keyboard.down('k')
    await wait(2800)
    await p.keyboard.up('k')
    assert.equal(await p.locator('#hearts path[fill]').count(), 0)
    assert.ok(
      (await p
        .locator('#stamina i')
        .evaluate((el) => parseFloat(el.style.width))) < 100,
    )
    await seed(22, -19.4, { power: 4 })
    await snap('battle')
    await p.keyboard.down('j')
    // Wait for the playable state, since WebKit frame timing varies.
    await p
      .locator('#hint')
      .filter({ hasText: '跳跃攀上巨兽' })
      .waitFor({ timeout: 4500 })
    console.log('boss', await p.locator('#enemy').innerText(), await msg())
    await p.tap('#jumpBtn')
    await wait(920)
    console.log('grip', await msg())
    assert.match(await msg(), /晶核/)
    await snap('crystal')
    await p.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem('windRealm-v050'))?.dead?.includes(0),
      null,
      { timeout: 5000 },
    )
    await p.keyboard.up('j')
    console.log('after', await stats(), await msg(), errors)
    assert.ok((await stats()).dead.includes(0))
    await p.reload()
    await p.waitForSelector('#quest span:not(:empty)')
    assert.match(await p.innerText('#quest'), /已击败/)
    await p.setViewportSize({ width: 667, height: 315 })
    await wait(200)
    await snap('compact')
    await p.setViewportSize({ width: 390, height: 844 })
    await wait(200)
    await snap('portrait')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
