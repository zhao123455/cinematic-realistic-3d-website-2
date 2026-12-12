import { MathUtils, Vector2 } from 'three'
import { worlds } from '../worlds'

export interface StageInput {
  index: number
  shot: number | null
  paused: boolean
  covered: boolean
}

const { clamp, lerp, smoothstep } = MathUtils

export class CameraRig {
  private target = new Vector2()
  private difference = new Vector2()
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  readonly pointer = new Vector2()
  readonly breeze = new Vector2()
  time = 0
  filmMix = 0

  constructor() {
    window.addEventListener('pointermove', this.track)
    document.addEventListener('pointerleave', this.center)
  }

  private track = (event: PointerEvent) => {
    this.target.set((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1)
  }
  private center = () => this.target.set(0, 0)

  dispose() {
    window.removeEventListener('pointermove', this.track)
    document.removeEventListener('pointerleave', this.center)
  }

  get still() { return this.reduced.matches }

  frame(aspect: number, { index, shot, paused }: StageInput, dt: number) {
    const motion = !this.still || shot !== null
    if (motion && !paused) {
      this.time += dt
      this.difference.subVectors(this.target, this.pointer).clampLength(0, 1)
      this.breeze.lerp(this.difference, 1 - Math.exp(-dt * 7))
      this.pointer.lerp(this.target, 1 - Math.exp(-dt * 4.5))
    } else if (!motion) this.pointer.set(0, 0)
    if (!motion || shot !== null) this.breeze.set(0, 0)
    const t = motion ? this.time : 0
    this.filmMix = lerp(this.filmMix, shot === null ? 0 : 1, 1 - Math.exp(-dt * 3.6))
    const filmMix = this.filmMix
    const close = shot === null ? 0 : smoothstep(shot, .04, .61) * (1 - smoothstep(shot, .65, 1))
    const portrait = 1 - smoothstep(aspect, .72, 1.1)
    const baseZoom = 1.055 + (motion ? .009 * Math.sin(t * .28) + .05 * Math.exp(-t * 1.1) : 0)
    const zoom = baseZoom + filmMix * (.035 + close * [.74, .61, .66, .52][index])
    const viewH = Math.min(900, 1600 / aspect) / zoom
    const viewW = viewH * aspect
    const padX = (1600 - viewW) / 2
    const padY = (900 - viewH) / 2
    const x = this.pointer.x * (1 - filmMix)
    const y = this.pointer.y * (1 - filmMix)
    let focusX = portrait * (126 + filmMix * 26) + x * 5 + Math.sin(t * .28) * 4
    let focusY = -Math.min(55, padY * .38) - y * 2 + Math.cos(t * .45) * 1.5
    let orbitX = x * 57 + Math.sin(t * .43) * 17
    let orbitY = -y * 32 + Math.sin(t * .37) * 9
    if (shot !== null) {
      const { eye, scarf } = worlds[index]
      const pull = close * filmMix
      // Follow the bird down toward the traveller; on the other shots, follow their gaze up.
      const path = index === 1 ? 1 - smoothstep(shot, .26, .76) : smoothstep(shot, .14, .77)
      const eyeX = index === 2 ? 983 : eye[0]
      focusX = lerp(focusX, lerp(scarf[0], eyeX, path) - 800, pull)
      focusY = lerp(focusY, 450 - lerp(scarf[1] - 90, eye[1] + 30, path), pull)
      orbitX += 64 * Math.sin(shot * 6.283) * filmMix
      orbitY += 29 * Math.sin(shot * 12.566) * filmMix
    }
    focusX = clamp(focusX, -Math.max(0, padX - 25), Math.max(0, padX - 25))
    focusY = clamp(focusY, -Math.max(0, padY - 14), Math.max(0, padY - 14))
    return { orbitX, orbitY, focusX, focusY, viewW, viewH, motion, t }
  }
}

export function pixelRatio(width: number, height: number) {
  return Math.min(window.devicePixelRatio, 2.5, 3840 / width, 3840 / height, Math.sqrt(8294400 / (width * height)))
}