import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { AnimationMixer } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const mac = '/Applications/Blender.app/Contents/MacOS/Blender'
const bin = process.env.BLENDER_BIN || (existsSync(mac) ? mac : 'blender')
const script = fileURLToPath(new URL('./export_glb.py', import.meta.url))

function exportGLB(input, output) {
  if (!existsSync(input)) throw Error('找不到 ' + input)
  if (existsSync(output)) throw Error('输出已存在，请换一个文件名 ' + output)
  const result = spawnSync(
    bin,
    [
      '--background',
      '--factory-startup',
      '--disable-autoexec',
      '--python-exit-code',
      '1',
      '--python',
      script,
      '--',
      input,
      output,
    ],
    { stdio: 'inherit' },
  )
  if (result.error) throw result.error
  if (result.status !== 0 || !existsSync(output))
    throw Error('Blender 导出失败')
}

async function check() {
  const dir = mkdtempSync(join(tmpdir(), 'wilds-'))
  try {
    const output = join(dir, 'rig.glb')
    exportGLB(resolve('public/rig/Knight.glb'), output)
    const bytes = readFileSync(output)
    const { scene, animations } = await new GLTFLoader().parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    )
    const mesh = scene.getObjectByProperty('isSkinnedMesh', true)
    if (!mesh || !animations.length) throw Error('未读取到蒙皮或动画')
    const mixer = new AnimationMixer(scene)
    const clip =
      animations.find((a) => a.name.includes('Running_A')) || animations[0]
    mixer.clipAction(clip).play()
    mixer.update(0)
    const bones = mesh.skeleton.bones
    const start = bones.map((b) => b.quaternion.clone())
    mixer.update(clip.duration * 0.25)
    if (!bones.some((b, i) => b.quaternion.angleTo(start[i]) > 0.001))
      throw Error('动画没有驱动骨骼')
    console.log(
      `Three.js 验证通过，${bones.length} 根骨骼，${animations.length} 段动画，已播放 ${clip.name}`,
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const [mode, input, output, ...extra] = process.argv.slice(2)
if (mode === 'check') await check()
else if (
  mode === 'export' &&
  /\.blend$/i.test(input) &&
  /\.glb$/i.test(output) &&
  !extra.length
)
  exportGLB(resolve(input), resolve(output))
else throw Error('用法 npm run blender:export -- model.blend model.glb')
