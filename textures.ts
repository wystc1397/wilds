/// <reference types="vite/client" />
import { bounded, safeMode, stage } from './boot'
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
  let ktx: KTX2Loader | undefined
  try {
    if (!safeMode) {
      try {
        stage('textures', '压缩纹理')
        ktx = new KTX2Loader(manager).setWorkerLimit(2).detectSupport(renderer)
        const result = await bounded(
          Promise.all(
            names.map((n) => ktx!.loadAsync('./world/' + n + '.ktx2')),
          ),
          6500,
        )
        for (const [i, u] of Object.values(surfaces).entries())
          u.value = result[i]
        return 'KTX2'
      } catch {
        /* Use the original JPG textures if decoding stalls. */
      } finally {
        ktx?.dispose()
      }
    }
    stage('textures', '兼容纹理')
    const jpeg = new T.TextureLoader()
    const files = await Promise.all(
      names.map(async (n) => {
        try {
          return await bounded(jpeg.loadAsync('./world/' + n + '.jpg'), 8500)
        } catch {
          return null
        }
      }),
    )
    for (const [i, u] of Object.values(surfaces).entries()) {
      const texture =
        files[i] ??
        new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1)
      texture.needsUpdate = true
      u.value = texture
    }
    return files.every(Boolean) ? 'JPG' : '基础纹理'
  } finally {
    stage('textures')
    for (const { value } of Object.values(surfaces))
      if (value) {
        value.wrapS = value.wrapT = T.RepeatWrapping
        value.anisotropy = 2
        value.colorSpace = T.NoColorSpace
      }
  }
}
