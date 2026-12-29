// files is injected at build time. Content-addressed keys let the current
// and installing workers coexist without ever overwriting a live asset.
const base = self.registration.scope
const bucket = 'wilds-offline:' + base
const packed = typeof DecompressionStream === 'function'
const entries = Object.keys(files).filter((n) =>
  packed ? !n.endsWith('.glb') : !n.endsWith('.glb.bin'),
)
const total = entries.reduce((sum, n) => sum + files[n].size, 0)
const key = (n) => base + '__wilds__/' + files[n].hash
const scopePath = new URL(base).pathname
async function report(state, bytes, file = '') {
  const clients = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  })
  for (const c of clients)
    if (c.url.startsWith(base))
      c.postMessage({ wilds: true, state, bytes, total, file })
}
async function valid(response, n) {
  if (!response || response.status !== 200) return false
  const b = await response.clone().arrayBuffer()
  if (b.byteLength !== files[n].size) return false
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', b))
  return (
    Array.from(hash, (x) => x.toString(16).padStart(2, '0')).join('') ===
    files[n].hash
  )
}
async function download(n, completed) {
  for (const reload of [false, true]) {
    const controller = new AbortController()
    let timer
    const pulse = () => {
      clearTimeout(timer)
      timer = setTimeout(() => controller.abort(), 30000)
    }
    pulse()
    try {
      const r = await fetch(
        base + n + (reload ? '?offline=' + files[n].hash.slice(0, 16) : ''),
        { cache: reload ? 'reload' : 'force-cache', signal: controller.signal },
      )
      if (r.ok && r.body) {
        const reader = r.clone().body.getReader()
        let loaded = 0,
          last = 0
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          pulse()
          loaded += value.length
          if (Date.now() - last > 500) {
            last = Date.now()
            await report(
              'saving',
              completed + Math.min(loaded, files[n].size),
              n,
            )
          }
        }
      }
      if (await valid(r, n)) return r
    } catch (err) {
      if (reload) throw err
    } finally {
      clearTimeout(timer)
    }
  }
  throw Error(n)
}
let running
function fill(installing) {
  if (running) return running
  running = (async () => {
    const cache = await caches.open(bucket)
    let bytes = 0,
      current = ''
    try {
      await report('saving', bytes)
      const missing = []
      for (const n of entries) {
        current = n
        if (await valid(await cache.match(key(n)), n)) bytes += files[n].size
        else missing.push(n)
      }
      for (const n of missing) {
        current = n
        await report('saving', bytes, n)
        const r = await download(n, bytes)
        await cache.put(key(n), r)
        bytes += files[n].size
      }
      await report(installing ? 'staged' : 'ready', bytes)
    } catch (err) {
      await report('error', bytes, current)
      throw err
    }
  })().finally(() => {
    running = null
  })
  return running
}
self.addEventListener('install', (e) => e.waitUntil(fill(true)))
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(bucket),
        keep = new Set(entries.map(key))
      for (const req of await cache.keys())
        if (!keep.has(req.url)) await cache.delete(req)
      await self.clients.claim()
      await report('ready', total)
    })(),
  ),
)
self.addEventListener('message', (e) => {
  if (e.data === 'apply') e.waitUntil(self.skipWaiting())
  if (e.data === 'repair') e.waitUntil(fill(false))
  if (e.data === 'status')
    e.waitUntil(
      (async () => {
        const cache = await caches.open(bucket)
        const keys = new Set((await cache.keys()).map((r) => r.url))
        const bytes = entries.reduce(
          (sum, n) => sum + (keys.has(key(n)) ? files[n].size : 0),
          0,
        )
        await report(bytes === total ? 'ready' : 'incomplete', bytes)
      })(),
    )
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (
    e.request.method !== 'GET' ||
    url.origin !== location.origin ||
    !url.pathname.startsWith(scopePath)
  )
    return
  const name = url.pathname.slice(scopePath.length) || 'index.html'
  if (!Object.hasOwn(files, name)) return
  e.respondWith(
    (async () => {
      const cache = await caches.open(bucket)
      const expand = packed && name.endsWith('.glb')
      const n = expand ? name + '.bin' : name
      const hit = await cache.match(key(n))
      if (!hit) return fetch(e.request)
      if (expand)
        return new Response(
          hit.body.pipeThrough(new DecompressionStream('gzip')),
          { headers: { 'Content-Type': 'model/gltf-binary' } },
        )
      return hit
    })(),
  )
})
