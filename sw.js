const files = {"assets/basis_transcoder-VXdx5NbI.wasm":{"size":527333,"hash":"6cf17dc889352c42e9acf8897107978d127005fe3386c36a0e3845e27967630a"},"assets/basis_transcoder-o4Hde_L7.js":{"size":57529,"hash":"8478b5b6d6b74e7d3082b89f6417321d8d1dc0307f2b30d4484bb11b441696a1"},"assets/index-BM7bg6dD.css":{"size":9234,"hash":"eb1175c3ca081cfe36344be72ecc4965863fbb62616c7b33ca1c9f83032bf458"},"assets/index-n_Vaoil2.js":{"size":347208,"hash":"eb109e026a11df0235f73d8960bc9c56f7d8c6e9c3fad950d5d4bbcc4bf8fb4f"},"assets/three-CaPAQWLy.js":{"size":559637,"hash":"6170cdc38f916c1fc3dbeb485ba3d96fc59e7d394e3460bf9cbd601545402fb0"},"icon-180.png":{"size":17909,"hash":"c163c78ed9c5c6b85920fd45770a2ff155c31f52b6f370cc2573ee3cd945aa1e"},"icon-192.png":{"size":19447,"hash":"9a9725bbecd73f3784fecfbec833232ba3175f362c3c7da81fbb5384df8b6452"},"icon-512.png":{"size":56721,"hash":"ffa2cd491308999940b510436d38576f6fb277a0ae4578f7c5c2cda26d39a55b"},"icon-mask.png":{"size":58819,"hash":"65aa9d723538d63f1650c80b0779e99b9ed0bd39b5eb073e95f5df5a069675fc"},"index.html":{"size":7459,"hash":"d8750234e0a65689564ed9b52c9f867b07efa92d3b45e64a701c76d3a7aa625c"},"manifest.webmanifest":{"size":568,"hash":"932d2c5ffde2b70f32d8c57fc4be3cb0a0ab3d95718c6ee307078d3a477cc1fa"},"rig/Knight.glb":{"size":1053860,"hash":"b906f20c71d3600feab8ca17ce4bb2ed6e8de16a19583f7990ee82e7bc4d013b"},"rig/Knight.glb.bin":{"size":509814,"hash":"278e16e039730e1c30524417b623945ed53b7cee15cf06b3671439fd62a67edb"},"rig/Lan090.glb":{"size":431620,"hash":"9af467ff92ee58996ddc733a4939a338130a631b31955e5a7532069ce141f126"},"rig/Lan090.glb.bin":{"size":116379,"hash":"ef5ec6d47b29981cbbe3b308b3df283092d3bea090ec7fb8dee0a01eb659b24e"},"rig/Lan100.glb":{"size":864784,"hash":"4e265d7cd0d725d1d926f6c9383034a1c7d02e9ebbbc9e1dc99555c442d658a7"},"rig/Lan100.glb.bin":{"size":228861,"hash":"bb59ff14b1c85b7a26b80b10a6fd3306dff920c7de2c3e1d90e15e5f895b19e0"},"rig/Rogue.glb":{"size":318960,"hash":"ce4e55a4d06ddfc6208ade3406fb69cb372af2326e7250e76b20c13251082a2c"},"rig/Rogue.glb.bin":{"size":156686,"hash":"9b7dadc7b1903d192db64187f87200c3644dba3fdec3baaeb51130383ed19012"},"world/brown_mud_02.jpg":{"size":449734,"hash":"cdc714b087ce0321cbe04bfad6878a38b44bbe65bf41016618e9f0a8c59c02e1"},"world/brown_mud_02.ktx2":{"size":218674,"hash":"1fa9c71566b4d48546ee135954340c0520a0b180fce9127c2bd64e99c9d448c5"},"world/grass_path_2.jpg":{"size":628868,"hash":"196b1ada44c4528ba6cc895a44f27a6f526cd2ecc533484cb7a43a0469abac6e"},"world/grass_path_2.ktx2":{"size":253435,"hash":"41790a20d05eaa1881fa90a9cdae85e3d3f7a544de79162ecc7b505c9e2fb5b2"},"world/rock_face_03.jpg":{"size":400432,"hash":"ea21137a70ae2a87e0347bc42a1ed875b63c7ccefad82d7c20d139185a200ebc"},"world/rock_face_03.ktx2":{"size":227506,"hash":"4e612700f472126f3a5ba648e014ea3974c872fe3230f2772f5a04ae6d080527"}}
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
