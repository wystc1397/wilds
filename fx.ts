// Short, non-musical impact and air sounds generated locally on a user gesture.
let ctx: AudioContext | undefined, noise: AudioBuffer
export let muted = false
export function unlock() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.5), ctx.sampleRate)
    const a = noise.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') void ctx.resume()
}
export function toggle() {
  muted = !muted
  unlock()
}
export function sound(
  kind: 'cut' | 'strike' | 'guard' | 'rock' | 'hurt' | 'arrow',
  heavy = false,
) {
  if (!ctx || muted) return
  const c = ctx,
    t = c.currentTime,
    air = kind === 'cut' || kind === 'arrow',
    metal = kind === 'guard' || kind === 'rock'
  const dur = air ? 0.19 : heavy ? 0.33 : 0.19
  const n = c.createBufferSource(),
    f = c.createBiquadFilter(),
    g = c.createGain()
  n.buffer = noise
  f.type = 'bandpass'
  f.Q.value = 0.68
  f.frequency.setValueAtTime(air ? 540 : metal ? 5200 : 2400, t)
  f.frequency.exponentialRampToValueAtTime(air ? 3800 : 230, t + dur * 0.72)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(
    air ? 0.37 : 0.86,
    t + (air ? 0.076 : 0.004),
  )
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  n.connect(f).connect(g).connect(c.destination)
  n.start(t)
  n.stop(t + dur)
  if (air) return
  for (const hz of metal
    ? [154, 1380, 3084]
    : [heavy ? 108 : 160, kind === 'hurt' ? 232 : 360]) {
    const osc = c.createOscillator(),
      amp = c.createGain()
    osc.frequency.setValueAtTime(hz, t)
    osc.frequency.exponentialRampToValueAtTime(
      hz > 1000 ? hz * 0.98 : 46,
      t + dur,
    )
    amp.gain.setValueAtTime(hz > 1000 ? 0.064 : hz > 200 ? 0.105 : 0.38, t)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(amp).connect(c.destination)
    osc.start(t)
    osc.stop(t + dur)
  }
}
