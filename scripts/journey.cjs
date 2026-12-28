const { webkit } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await webkit.launch()
  try {
    const p = await browser.newPage({
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: true,
    })
    const errors = []
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 500))
    })
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(5500)
    const ready = async () => {
      await p.waitForSelector('#quest span:not(:empty)')
      await p.waitForTimeout(300)
    }
    const seed = async (data) => {
      await p.evaluate(
        (v) => sessionStorage.setItem('next', JSON.stringify(v)),
        data,
      )
      await p.reload()
      await ready()
    }
    const save = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem('windRealm-v050')))
    const btn = (name) => p.getByRole('button', { name }).click()
    await p.addInitScript(() => {
      const next = sessionStorage.getItem('next')
      if (next) {
        localStorage.setItem('windRealm-v050', next)
        sessionStorage.removeItem('next')
      }
    })
    await p.goto(process.env.WILD_URL || 'http://127.0.0.1:4198/')
    await ready()
    await p.tap('#map')
    await btn('追踪 · 风起')
    await p.waitForTimeout(200)
    assert.match(await p.innerText('#quest'), /风塔/)
    await seed({ x: -9, z: 88 })
    await p.tap('#take')
    assert.deepEqual((await save()).towers, [0])
    await seed({ ...(await save()), x: 0, z: 85 })
    await p.tap('#map')
    await btn('传送 · 风起')
    assert.equal((await save()).x, -9)
    await p.tap('#take')
    await p.waitForTimeout(450)
    assert.match(await p.innerText('#hint'), /收翼/)
    console.log('Tower, save, travel, flight OK')
    await seed({ x: 2.79, z: 85.1, hp: 2, food: 4 })
    await p.tap('#take')
    assert.equal((await save()).ore, 2)
    await p.tap('#bagBtn')
    await btn('旅人工坊')
    await btn('熬制果酱')
    await btn('长弓 +1')
    assert.equal((await save()).bowLv, 1)
    assert.equal((await save()).ore, 0)
    assert.equal((await save()).food, 2)
    await btn('返回行囊')
    await btn('使用果酱')
    assert.equal((await save()).hp, 5)
    assert.equal((await save()).meals, 0)
    console.log('Gather, craft, upgrade, heal OK')
    const snap = (name) =>
      p.screenshot({ path: '/tmp/wilds-' + name + '.jpg', quality: 90 })
    await seed({ x: 0, z: 85, towers: [0], clock: 450 })
    await snap('rain')
    await p.tap('#pause')
    await btn('休息到夜晚')
    await p.waitForTimeout(440)
    assert.match(await p.innerText('#skyClock'), /星夜/)
    await snap('night')
    await p.tap('#pause')
    await btn('休息到清晨')
    await p.waitForTimeout(350)
    await p.tap('#map')
    await snap('map')
    await btn('逐风挑战')
    await btn('起飞')
    await p.waitForTimeout(450)
    await snap('race')
    const gate = async (i) =>
      p
        .locator('#quest span')
        .filter({ hasText: '穿环 ' + i + '/7' })
        .waitFor()
    await gate(1)
    await p.keyboard.down('d')
    await p.waitForTimeout(390)
    await p.keyboard.up('d')
    await gate(4)
    await p.keyboard.down('a')
    await p.waitForTimeout(380)
    await p.keyboard.up('a')
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('windRealm-v050'))?.bestFlight > 0,
      null,
      { timeout: 7500 },
    )
    console.log('Flight', await save())
    assert.equal((await save()).ore, 3)
    await p.reload()
    await ready()
    await p.tap('#map')
    await btn('逐风挑战')
    assert.match(await p.innerText('#content'), /个人纪录.*秒/)
    await btn('起飞')
    await gate(1)
    await p.tap('#jumpBtn')
    await p.waitForTimeout(300)
    assert.match(await p.innerText('#notice'), /挑战结束/)
    for (const [x, z, id] of [
      [96, 23, 1],
      [-128, -82, 2],
    ]) {
      await seed({ x, z })
      await p.tap('#take')
      assert.deepEqual((await save()).towers, [id])
    }
    console.log('Record, abort and all three towers OK')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
