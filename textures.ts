/// <reference types="vite/client" />
import * as T from 'three'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import script from 'three/examples/jsm/libs/basis/basis_transcoder.js?url'
import wasm from 'three/examples/jsm/libs/basis/basis_transcoder.wasm?url'

export const surfaces = {
  rockTex: { value: null as T.Texture | null },
  soilTex: { value: null as T.Texture | null },
  grassTex: { value: null as T.Texture | null },
}
const names = ['rock_face_03', 'brown_mud_02', 'grass_path_2']
export async function terrainTextures(renderer: T.WebGLRenderer) {
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) =>
    url.endsWith('basis_transcoder.js')
      ? script
      : url.endsWith('basis_transcoder.wasm')
        ? wasm
        : url,
  )
  const ktx = new KTX2Loader(manager).setWorkerLimit(2).detectSupport(renderer)
  const jpeg = new T.TextureLoader()
  let timer = 0
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(Error('texture timeout')), 6500)
    })
    const result = await Promise.race([
      Promise.all(names.map((n) => ktx.loadAsync('./world/' + n + '.ktx2'))),
      timeout,
    ])
    for (const [i, u] of Object.values(surfaces).entries()) u.value = result[i]
    return 'KTX2'
  } catch {
    await Promise.all(
      Object.values(surfaces).map(async (u, i) => {
        u.value = await jpeg.loadAsync('./world/' + names[i] + '.jpg')
      }),
    )
    return 'JPG'
  } finally {
    clearTimeout(timer)
    for (const { value } of Object.values(surfaces))
      if (value) {
        value.wrapS = value.wrapT = T.RepeatWrapping
        value.anisotropy = 2
        value.colorSpace = T.NoColorSpace
      }
    ktx.dispose()
  }
}
