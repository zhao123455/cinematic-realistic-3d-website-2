import { worlds } from '../worlds'
import { CameraRig, pixelRatio, type StageInput } from './framing'

// Keep the framing, camera track and weather when WebGL2 is unavailable.
export function createProjector(canvas: HTMLCanvasElement, read: () => StageInput) {
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return
  const camera = new CameraRig()
  let image: HTMLImageElement | null = null
  let outgoing: HTMLImageElement | null = null
  let previous: StageInput | null = null
  let raf = 0, last = 0, fade = 1

  const sparks = Array.from({ length: 185 }, () => [Math.random(), Math.random(), Math.random()])
  function render(now: number) {
    raf = requestAnimationFrame(render)
    const photo = canvas.previousElementSibling as HTMLImageElement
    if (now - last < 1000 / 32 || document.hidden || !photo?.naturalWidth || !ctx) return
    const input = read()
    const { index, shot } = input
    const dt = Math.min(.2, (now - last) / 1000)
    last = now
    const ratio = pixelRatio(canvas.clientWidth, canvas.clientHeight)
    const width = Math.floor(canvas.clientWidth * ratio)
    const height = Math.floor(canvas.clientHeight * ratio)
    if (!width || !height) return
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    } else if (previous?.shot === shot && image === photo && !outgoing &&
      (input.covered || (input.paused && camera.filmMix > .995) || (camera.still && shot === null && camera.filmMix < .002))) return

    if (photo !== image) {
      outgoing = image
      image = photo
      fade = outgoing && !camera.still ? 0 : 1
    }
    previous = input
    const { orbitX, orbitY, focusX, focusY, viewW, t } = camera.frame(width / height, input, dt)
    const scale = width / viewW
    ctx.setTransform(scale, 0, 0, scale,
      width / 2 - (800 + focusX + orbitX * .15) * scale,
      height / 2 - (450 - focusY - orbitY * .15) * scale)
    if (outgoing) {
      ctx.drawImage(outgoing, 0, 0, 1600, 900)
      fade = Math.min(1, fade + dt / .82)
      if (fade === 1) outgoing = null
    }
    ctx.globalAlpha = fade
    ctx.drawImage(image, 0, 0, 1600, 900)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const { glow, eye } = worlds[index]
    const rgb = glow.map(v => Math.round(255 * v)).join(' ')
    const spot = (x: number, y: number) => {
      const halo = ctx.createRadialGradient(x, y, 0, x, y, 86)
      halo.addColorStop(0, `rgb(${rgb} / ${.34 + .08 * Math.sin(t * 1.3)})`)
      halo.addColorStop(.42, `rgb(${rgb} / .105)`)
      halo.addColorStop(1, `rgb(${rgb} / 0)`)
      ctx.fillStyle = halo
      ctx.fillRect(x - 86, y - 86, 172, 172)
    }
    spot(eye[0], eye[1])
    if (index === 2) spot(834, 286)

    ctx.fillStyle = ['#ff8b36', '#ff952b', '#ceeaff', '#c3dee1'][index]
    for (const [a, b, z] of sparks) {
      const speed = index === 3 ? .48 : .046
      const age = (a + t * speed * (z + .5)) % 1
      const x = b * 1870 - 310 + age * 320 - orbitX * z + Math.sin(t + a * 8) * 19
      const y = 900 * (index < 2 ? 1 - age : age) + orbitY * z
      const energy = Math.sin(age * Math.PI) * (.55 + .27 * Math.sin(t * 3 + 90 * b))
      ctx.globalAlpha = fade * energy * (index === 0 ? 1 - age : index === 3 ? .35 : 1)
      ctx.beginPath()
      ctx.ellipse(x, y, z + .32, index === 3 ? 7 : 2 * z + .6, .68, 0, 2 * Math.PI)
      ctx.fill()
    }
    ctx.restore()
    ctx.globalAlpha = 1
    canvas.classList.add('ready')
  }

  raf = requestAnimationFrame(render)
  return () => {
    camera.dispose()
    cancelAnimationFrame(raf)
  }
}