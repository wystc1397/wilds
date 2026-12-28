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
        path: 'screenshots/v32/' + name + '.jpg',
        quality: 91,
      })
    }
    await p.goto(process.env.WILD_URL || 'http://127.0.0.1:4212/')
    await ready()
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
    const saved = async (field) =>
      p.waitForFunction(
        (k) => JSON.parse(localStorage.getItem('windRealm-v050'))?.[k] > 0,
        field,
      )
    await p.tap('#map')
    await button('长风驿站')
    await shot('station')
    await p.keyboard.down('w')
    await p.waitForFunction(() =>
      document.querySelector('#hint').textContent.includes('攀壁'),
    )
    await shot('wall')
    await p.keyboard.up('w')
    await seed({ x: 99, z: 81.6 })
    await p.tap('#bagBtn')
    await button('更换武器')
    await button('伐木斧')
    await p.tap('#attack')
    await saved('timber')
    assert.equal((await save()).timber, 3)
    await seed({ x: 101, z: 84.45, weapon: 2 })
    await p.tap('#attack')
    await saved('ore')
    assert.equal((await save()).ore, 2)
    await p.reload()
    await ready()
    assert.ok((await save()).harvested.includes(3))
    await seed({ x: 102, z: 79.45 })
    await p.tap('#attack')
    await saved('timber')
    assert.ok((await save()).crates.includes(2))
    console.log('wood, mining, persistence and crates passed')
    await seed({ x: 109, z: 81.3 })
    await p.tap('#take')
    await wait(900)
    await shot('fire')
    await seed({ x: 0, z: 84.95 })
    await p.tap('#jumpBtn')
    await wait(120)
    await p.tap('#jumpBtn')
    await p.tap('#switch')
    await p.keyboard.down('j')
    await p.waitForSelector('#aim.full')
    await shot('air')
    await p.keyboard.up('j')
    console.log('flight passed')
    await seed({ x: 0, z: 84.95 })
    const map = async (name) => {
      await p.tap('#map')
      await button(name)
      await wait(460)
    }
    await map('浅溪钓台')
    await p.tap('#take')
    await p.waitForFunction(() =>
      document.querySelector('#hint').textContent.includes('上钩'),
    )
    await p.tap('#take')
    await saved('fish')
    await shot('fish')
    await p.tap('#bagBtn')
    await button('野外料理')
    await button('制作耐热凉饮')
    await button('食用耐热凉饮 ×1')
    assert.equal((await save()).buff, 3)
    await p.tap('#pause')
    await button('休息到雨季午后')
    await wait(450)
    assert.match(await p.innerText('#skyClock'), /阵雨/)
    console.log('fishing, cooking, climate passed')
    await p.tap('#pause')
    await button('休息到清晨')
    await map('长风马场')
    await shot('horse')
    await p.tap('#take')
    assert.equal((await save()).tamed, true)
    await p.tap('#take')
    await shot('ride')
    assert.match(await p.innerText('#hint'), /下马/)
    await p.keyboard.down('w')
    await p.keyboard.down('r')
    await wait(600)
    await shot('ride2')
    await p.keyboard.up('w')
    await p.keyboard.up('r')
    await p.tap('#pause')
    await button('实景拍照')
    await p.mouse.move(415, 135)
    await p.mouse.down()
    await p.mouse.move(530, 145, { steps: 6 })
    await p.mouse.up()
    await button('拉远')
    await button('拉远')
    await shot('saddle')
    await button('返回游戏')
    await wait(200)
    await p.tap('#take')
    await p.reload()
    await ready()
    await p.tap('#bagBtn')
    await button('呼唤坐骑')
    await p.waitForFunction(() =>
      document.querySelector('#hint').textContent.includes('骑乘'),
    )
    console.log('mount, gallop and persistence passed')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
