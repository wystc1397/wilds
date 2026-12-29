// Test on a subpath like Pages. The server returns no game files during offline checks.
const { webkit, chromium } = require('playwright')
const http = require('node:http')
const fs = require('node:fs')
const crypto = require('node:crypto')
const assert = require('node:assert/strict')
const original = fs.readFileSync('dist/sw.js', 'utf8')
const files = JSON.parse(original.split('\n')[0].split(' = ')[1])
const types = {
  js: 'application/javascript',
  css: 'text/css',
  html: 'text/html',
  jpg: 'image/jpeg',
  png: 'image/png',
  wasm: 'application/wasm',
  webmanifest: 'application/manifest+json',
}
const html = Buffer.from(
  fs
    .readFileSync('dist/index.html', 'utf8')
    .replace('</title>', ' · UPDATED</title>'),
)
let blocked = false,
  changed = false,
  requests = []
const server = http.createServer((req, res) => {
  const path =
    new URL(req.url, 'http://localhost').pathname.slice('/wilds/'.length) ||
    'index.html'
  if (blocked || !(path === 'sw.js' || Object.hasOwn(files, path))) {
    res.writeHead(503)
    return res.end()
  }
  requests.push(path)
  let data = fs.readFileSync('dist/' + path)
  if (changed && path === 'index.html') data = html
  if (changed && path === 'sw.js')
    data = original.replace(
      original.split('\n')[0],
      'const files = ' + JSON.stringify(files),
    )
  res.writeHead(200, {
    'Content-Type': types[path.split('.').at(-1)] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  })
  res.end(data)
})
;(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = 'http://127.0.0.1:' + server.address().port + '/wilds/'
  const browser = process.argv.includes('--chrome')
    ? await chromium.launch({ channel: 'chrome' })
    : await webkit.launch()
  try {
    const p = await browser.newPage({
      viewport: { width: 852, height: 393 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    })
    p.setDefaultTimeout(18000)
    p.on('pageerror', (e) => console.log('error', e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 150))
    })
    const ready = () => p.waitForSelector('#loading', { state: 'detached' })
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    const panel = async () => {
      await p.tap('#pause')
      await click('离线与更新')
    }
    const cached = () =>
      p.waitForFunction(() =>
        document
          .querySelector('#offlineStatus')
          ?.textContent.includes('可离线游玩'),
      )
    await p.goto(base + '?v=0.32.2')
    await ready()
    await panel()
    try {
      await cached()
    } catch (e) {
      console.log(await p.innerText('#content'), requests)
      throw e
    }
    console.log(await p.innerText('#offlineStatus'))
    await p.evaluate(() => localStorage.setItem('wilds.graphics', '0'))
    await p.evaluate(async () => {
      const cache = await caches.open(
        (await caches.keys()).find((k) => k.startsWith('wilds-offline:')),
      )
      await cache.delete((await cache.keys())[0])
    })
    requests = []
    await click('检查与修复')
    await cached()
    console.log('repair', requests)
    assert.equal(requests.filter((n) => n !== 'sw.js').length, 1)
    blocked = true
    await p.goto(base + '?source=home&safe=1', { waitUntil: 'commit' })
    await ready()
    await p.tap('#pause')
    assert.match(await p.innerText('#content'), /轻量角色.*JPG/)
    console.log('offline home launch OK')
    blocked = false
    await click('离线与更新')

    files['index.html'] = {
      size: html.length,
      hash: crypto.createHash('sha256').update(html).digest('hex'),
    }
    changed = true
    requests = []
    await click('检查更新')
    await p.waitForSelector('#applyUpdate:visible')
    console.log('update', requests)
    assert.deepEqual(
      requests.filter((n) => n !== 'sw.js'),
      ['index.html'],
    )
    await Promise.all([p.waitForEvent('domcontentloaded'), click('保存并更新')])
    await ready()
    assert.match(await p.title(), /UPDATED/)
    blocked = true
    await p.goto(base + '?v=changed', { waitUntil: 'commit' })
    await ready()
    await p.tap('#pause')
    assert.match(await p.innerText('#content'), /轻量角色.*KTX2/)
    assert.equal(
      await p.evaluate(() => localStorage.getItem('wilds.graphics')),
      '0',
    )
    console.log('offline incremental update, settings OK')
  } finally {
    await browser.close()
    server.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
