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
    p.setDefaultTimeout(10000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-400))
    })
    const save = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem('windRealm-v050')))
    const button = (name) =>
      p.getByRole('button', { name, exact: true }).click()
    const wait = (n) => p.waitForTimeout(n)
    const ready = async () => {
      await p.waitForSelector('#loading', { state: 'detached' })
      await wait(360)
    }
    const shot = async (name) => {
      await wait(280)
      await p.screenshot({
        path: 'screenshots/v18/' + name + '.jpg',
        quality: 91,
      })
    }
    await p.goto(process.env.WILD_URL || 'http://127.0.0.1:4212/')
    await ready()
    await p.tap('#bagBtn')
    await button('旅人衣橱')
    await button('霜海')
    await button('实景拍照')
    await shot('dye')
    await button('返回游戏')
    assert.equal((await save()).outfit, 1)
    await p.tap('#trial')
    await p.tap('#lock')
    await p.waitForSelector('#lockMark')
    await shot('lock')
    await p.keyboard.press('l')
    await p.waitForSelector('#lockMark', { state: 'hidden' })
    console.log('Dye and lock OK')
    await p.addInitScript(() => {
      const s = sessionStorage.getItem('next')
      if (s) {
        localStorage.setItem('windRealm-v050', s)
        sessionStorage.removeItem('next')
      }
    })
    async function seed(data) {
      await p.evaluate(
        (s) => sessionStorage.setItem('next', JSON.stringify(s)),
        data,
      )
      await p.reload()
      await ready()
    }
    await seed({ x: 0, z: 84.95 })
    await p.tap('#map')
    await button('松林靶场')
    await button('开始射靶')
    await shot('range')
    for (let i = 0; i < 30; i++) {
      await p.keyboard.press('j')
      await wait(587)
    }
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('windRealm-v050')).rangeBest > 0,
    )
    console.log('Range', await save())
    assert.ok((await save()).rangeBest >= 8)
    assert.equal((await save()).ore, 2)
    await seed({ x: 0, z: 84.95 })
    await p.tap('#map')
    await button('松灯营地')
    await shot('camp')
    await p.tap('#take')
    await button('接受委托')
    for (const [x, z] of [
      [136, 56],
      [148, 63],
      [144, 73],
    ]) {
      await seed({ ...(await save()), x, z })
      await p.tap('#take')
    }
    assert.equal((await save()).lights.length, 3)
    await p.tap('#map')
    await button('松灯营地')
    await p.tap('#take')
    await button('领取报酬')
    assert.equal((await save()).contract, 2)
    assert.equal((await save()).ore, 3)
    await p.tap('#take')
    await button('围炉休息')
    await shot('night')
    console.log('Camp OK')
    await seed({ x: 0, z: 84.95, power: 4, bowLv: 2 })
    await p.tap('#map')
    await button('苍风守望者')
    await button('前往北坡')
    await shot('guardian')
    await p.tap('#switch')
    await wait(450)
    // A shockwave can interrupt the draw. Retry quick shots between pulses.
    for (let i = 0; i < 12 && !(await save()).dead.includes(100); i++) {
      await p.keyboard.press('j')
      await wait(590)
    }
    console.log('guardian', await save(), await p.innerText('#enemy'))
    assert.ok((await save()).dead.includes(100))
    assert.equal((await save()).ore, 4)
    await seed({ x: 0, z: 84.95 })
    await p.tap('#jumpBtn')
    await wait(160)
    await p.tap('#jumpBtn')
    await p.waitForSelector('#sprint.gust')
    await p.tap('#sprint')
    await shot('gust')
    assert.match(await p.innerText('#hint'), /冲刺|恢复/)
    await p.tap('#pause')
    await button('帧率 · 自动')
    await button('继续旅程')
    await p.reload()
    await ready()
    await p.tap('#pause')
    await button('帧率 · 省电 30')
    console.log('Gust and frame limit OK')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
