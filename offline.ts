let reg: ServiceWorkerRegistration | undefined
let status = '准备离线资源'
let installing = false
let applying = false
let announce: (s: string) => void = () => {}
const sw = navigator.serviceWorker
const mb = (n: number) => (n / 1000000).toFixed(2) + ' MB'
function show(s: string) {
  status = s
  const info = document.getElementById('offlineStatus')
  if (info) info.textContent = status
  const apply = document.getElementById('applyUpdate')
  if (apply) apply.hidden = !reg?.waiting
}
function error() {
  show('离线缓存未完成 · 请联网后检查与修复')
}
function watch(worker: ServiceWorker) {
  installing = true
  const changed = () => {
    if (worker.state === 'installed' && sw.controller) {
      installing = false
      show('新版已下载，可保存并更新')
      announce('新版已下载 · 暂停 → 离线与更新')
    }
    if (worker.state === 'activated') {
      installing = false
      worker.postMessage('status')
      announce('离线资源已就绪')
    }
    if (worker.state === 'redundant') {
      installing = false
      error()
    }
  }
  worker.addEventListener('statechange', changed)
  changed()
}
async function register() {
  const current = await sw.getRegistration('./')
  reg =
    current?.active && current.scope === new URL('./', location.href).href
      ? current
      : await sw.register('./sw.js', { scope: './', updateViaCache: 'none' })
  reg.onupdatefound = () => {
    if (reg?.installing) watch(reg.installing)
  }
  if (reg.installing) watch(reg.installing)
  else if (reg.waiting) show('新版已下载，可保存并更新')
  else {
    reg.active?.postMessage('status')
    if (current?.active && navigator.onLine) reg.update().catch(() => {})
  }
}
export function startOffline(notify: (s: string) => void) {
  announce = notify
  if (!import.meta.env.PROD || !sw || !window.isSecureContext) {
    show('当前环境无法使用离线缓存，请从正式站打开')
    return
  }
  sw.addEventListener('controllerchange', () => {
    if (applying) location.reload()
  })
  sw.addEventListener('message', (e) => {
    const d = e.data
    if (!d?.wilds) return
    const size = mb(d.bytes) + ' / ' + mb(d.total)
    const hint = d.file ? ' · ' + d.file : ''
    if (d.state === 'saving')
      show(
        '缓存中 ' + Math.floor((d.bytes * 100) / d.total) + '%　' + size + hint,
      )
    if (d.state === 'staged') show('资源校验通过 · ' + size)
    if (d.state === 'error')
      show('缓存失败 · ' + d.file + ' · 请检查网络和可用空间')
    if (d.state === 'incomplete') show('缓存不完整 · ' + size + ' · 请联网修复')
    if (d.state === 'ready' && !reg?.waiting && !installing)
      show('可离线游玩 · ' + mb(d.total))
  })
  register().catch(error)
}
export function offlinePanel(
  content: HTMLElement,
  footer: HTMLElement,
  save: () => void,
) {
  const info = document.createElement('p')
  info.id = 'offlineStatus'
  info.setAttribute('role', 'status')
  info.textContent = status
  content.append(
    info,
    '在 iPhone Safari 点分享 → 添加到主屏幕。首次从主屏幕打开请保持联网，等到显示“可离线游玩”后再断网。修复只校验游戏文件，不删除存档。',
  )
  const button = (text: string, fn: () => void) => {
    const b = document.createElement('button')
    b.textContent = text
    b.onclick = fn
    footer.append(b)
    return b
  }
  if (!sw || !import.meta.env.PROD) return
  button('检查与修复', async () => {
    if (installing || reg?.waiting) return
    show('正在校验离线资源')
    try {
      if (!reg?.active) await register()
      else reg.active.postMessage('repair')
    } catch {
      error()
    }
  })
  button('检查更新', async () => {
    if (installing || reg?.waiting) return
    try {
      if (!reg?.active) await register()
      else {
        await reg.update()
        if (!reg.installing && !reg.waiting) reg.active.postMessage('status')
      }
    } catch {
      show('更新检查失败 · 请确认已联网')
    }
  })
  const apply = button('保存并更新', () => {
    if (!reg?.waiting) return
    save()
    applying = true
    reg.waiting.postMessage('apply')
  })
  apply.id = 'applyUpdate'
  apply.hidden = !reg?.waiting
}
