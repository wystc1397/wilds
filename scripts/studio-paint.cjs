// Build non-destructive OpenRaster templates from the actual WebGL base colors.
const { webkit } = require('playwright')
const { createServer } = require('vite')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
;(async () => {
  const server = await createServer({ server: { host: '127.0.0.1', port: 0 } })
  await server.listen()
  let browser
  try {
    browser = await webkit.launch()
    const page = await browser.newPage()
    await page.route('**/swatches.html', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<html></html>' }),
    )
    await page.goto(server.resolvedUrls.local[0] + 'swatches.html')
    const files = await page.evaluate(async () => {
      const { portrait } = await import('/lanFace.ts')
      const { tunic } = await import('/tunic.ts')
      return [portrait('smile', true).image, tunic(true).map.image].map((c) => {
        const blank = document.createElement('canvas')
        blank.width = c.width
        blank.height = c.height
        return {
          w: c.width,
          h: c.height,
          base: c.toDataURL(),
          paint: blank.toDataURL(),
        }
      })
    })
    fs.mkdirSync('art.local', { recursive: true })
    for (const [i, { w, h, base, paint }] of files.entries()) {
      const name = i ? 'coat' : 'smile',
        out = path.resolve('art.local/Lan-' + name + '.ora')
      const tmp = fs.mkdtempSync(path.resolve('art.local/ora-'))
      try {
        const put = (n, data) => fs.writeFileSync(path.join(tmp, n), data)
        const png = (data) => Buffer.from(data.split(',')[1], 'base64')
        put('mimetype', 'image/openraster')
        put('mergedimage.png', png(base))
        put('base.png', png(base))
        put('paint.png', png(paint))
        put(
          'stack.xml',
          '<image version="0.0.3" w="' +
            w +
            '" h="' +
            h +
            '" name="Lan"><stack><layer name="精绘" src="paint.png" x="0" y="0" opacity="1.0" visibility="visible"/><layer name="底色" src="base.png" x="0" y="0" opacity="1.0" visibility="visible"/></stack></image>',
        )
        fs.copyFileSync(
          path.join(tmp, 'base.png'),
          'art.local/Lan-' + name + '.png',
        )
        if (!fs.existsSync(out))
          execFileSync(
            'zip',
            [
              '-0',
              out,
              'mimetype',
              'stack.xml',
              'base.png',
              'paint.png',
              'mergedimage.png',
            ],
            { cwd: tmp },
          )
      } finally {
        fs.rmSync(tmp, { force: true, recursive: true })
      }
    }
  } finally {
    await browser?.close()
    await server.close()
  }
})()
