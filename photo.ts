import * as T from 'three'
import { ground, clamp } from './terrain'

// Re-render the frozen scene only on input, including the frame used for export.
export function photoMode(
  dialog: HTMLDialogElement,
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  hero: T.Object3D,
  head: T.Object3D,
  light: () => void,
) {
  const target = new T.Vector3(),
    original = camera.clone()
  const bar = document.createElement('nav')
  bar.id = 'photo'
  dialog.append(bar)
  let active = false,
    dirty = false,
    yaw = 0,
    pitch = 0,
    distance = 4,
    portrait = false
  const button = (label: string, action: () => void) => {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = () => {
      action()
      dirty = true
    }
    bar.append(b)
  }
  function render() {
    if (!active || !dirty) return
    dirty = false
    if (portrait) {
      head.getWorldPosition(target)
      target.y += 0.16
    } else {
      hero.getWorldPosition(target)
      target.y += 1.04
    }
    camera.fov = 38
    camera.updateProjectionMatrix()
    camera.position
      .setFromSphericalCoords(distance, Math.PI / 2 - pitch, yaw)
      .add(target)
    camera.position.y = Math.max(
      camera.position.y,
      ground(camera.position.x, camera.position.z) + 0.15,
    )
    camera.lookAt(target)
    light()
    renderer.render(scene, camera)
  }
  button('全身', () => {
    distance = 3.92
    portrait = false
  })
  button('特写', () => {
    distance = 1.55
    portrait = true
  })
  button('拉近', () => (distance = Math.max(1, distance * 0.81)))
  button('拉远', () => (distance = Math.min(12, distance * 1.25)))
  button('保存照片', () => {
    dirty = true
    render()
    renderer.domElement.toBlob((blob) => {
      if (!blob) return
      const link = document.createElement('a')
      link.download = 'Wilds-' + Date.now() + '.png'
      link.href = URL.createObjectURL(blob)
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    })
  })
  button('返回游戏', () => dialog.close())
  let pointer = -1,
    x = 0,
    y = 0
  dialog.addEventListener('pointerdown', (e) => {
    if (!active || pointer !== -1 || e.target !== dialog) return
    dialog.setPointerCapture((pointer = e.pointerId))
    x = e.clientX
    y = e.clientY
  })
  dialog.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer || !active) return
    yaw -= (e.clientX - x) * 0.009
    pitch = clamp(pitch + (e.clientY - y) * 0.006, -0.55, 1.18)
    x = e.clientX
    y = e.clientY
    dirty = true
  })
  dialog.addEventListener('lostpointercapture', () => (pointer = -1))
  window.addEventListener('resize', () => (dirty = true))
  dialog.addEventListener('close', () => {
    if (!active) return
    dialog.classList.remove('shooting')
    active = false
    const aspect = camera.aspect
    camera.copy(original)
    camera.aspect = aspect
    camera.fov = innerWidth < innerHeight ? 74 : 56
    camera.updateProjectionMatrix()
  })
  return {
    render,
    start() {
      original.copy(camera)
      yaw = hero.rotation.y + 0.34
      pitch = 0.06
      distance = 3.92
      portrait = false
      active = dirty = true
      dialog.classList.add('shooting')
    },
  }
}
