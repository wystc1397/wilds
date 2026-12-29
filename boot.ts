// Counts finished startup tasks. Parallel tasks may complete in any order.
export const safeMode = new URLSearchParams(location.search).get('safe') === '1'
const tasks = new Map([
  ['graphics', '图形引擎'],
  ['world', '构建地形'],
  ['Knight', '动作骨架'],
  ['Rogue', '对练角色'],
  ['hero', '主角'],
  ['textures', '地表纹理'],
  ['scene', '场景'],
  ['frame', '首帧'],
])
const total = tasks.size
export function stage(key: string, label?: string) {
  const panel = document.getElementById('loading')
  if (!panel || panel.dataset.failed) return
  window.dispatchEvent(new Event('wilds-progress'))
  if (label) tasks.set(key, label)
  else tasks.delete(key)
  const percent = Math.round((100 * (total - tasks.size)) / total)
  panel.querySelector('progress')!.value = percent
  panel.querySelector('output')!.textContent =
    percent +
    '%　' +
    ([...tasks.values()].slice(0, 3).join(' · ') || '准备就绪')
}
export function failBoot(reason: string) {
  window.dispatchEvent(new CustomEvent('wilds-failed', { detail: reason }))
}
export async function bounded<T>(
  job: Promise<T>,
  ms: number,
  abort?: AbortController,
) {
  let timer = 0
  try {
    return await Promise.race([
      job,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => {
          abort?.abort()
          reject(new Error('超时'))
        }, ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
