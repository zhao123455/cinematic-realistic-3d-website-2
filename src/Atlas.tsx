import { useEffect, useRef } from 'react'
import { worlds, wrap } from './worlds'
import { Ornament } from './Artwork'

const tau = 2 * Math.PI
const quarter = tau / 4
const gold = '#e4c693'
const stars = worlds.flatMap((group, side) => group.mansions.map((name, i) => ({
  name: name[0], side,
  longitude: (side + (i - 3) / 7) * quarter,
  latitude: .14 * Math.sin((i + side) * 1.65) + .105 * Math.cos(i * 3.04),
})))

interface Position { x: number; y: number; z: number }

// This is a symbolic armillary, laid out in the traditional four groups of seven.
function drawInstrument(canvas: HTMLCanvasElement, selected: () => number, choose: (index: number) => void) {
  const ctx = canvas.getContext('2d')!
  let size = 1, frame = 0, now = 0
  let heading = -selected() * quarter, pitch = -.27
  let goal = heading
  let drag: { x: number; y: number; angle: number; tilt: number } | null = null
  let index = selected()
  let points: Position[] = []
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const dust = Array.from({ length: 360 }, (_, i) => ({
    a: i * 2.39996, b: Math.asin((i / 360) * 2 - 1), r: .36 + Math.random() * .96,
  }))

  function resize() {
    size = canvas.clientWidth
    const dpr = Math.min(2, window.devicePixelRatio)
    canvas.width = canvas.height = size * dpr
    const unit = size * dpr / 680
    ctx.setTransform(unit, 0, 0, unit, 340 * unit, 340 * unit)
  }

  function project(a: number, b: number, r = 1): Position {
    const lon = a + heading
    const x = Math.sin(lon) * Math.cos(b)
    const y = Math.sin(b)
    const z = Math.cos(lon) * Math.cos(b)
    const h = y * Math.cos(pitch) - z * Math.sin(pitch)
    const depth = y * Math.sin(pitch) + z * Math.cos(pitch)
    const scale = (235 * r) / (1 - depth * .14)
    return { x: (x * .966 + h * .259) * scale, y: (h * .966 - x * .259) * scale, z: depth }
  }

  function circle(x: number, y: number, radius: number, fill: boolean) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, tau)
    if (fill) ctx.fill()
    else ctx.stroke()
  }

  function path(coords: Position[], close = false) {
    ctx.beginPath()
    coords.forEach(p => ctx.lineTo(p.x, p.y))
    if (close) ctx.closePath()
    ctx.stroke()
  }

  function loops() {
    ctx.lineWidth = .85
    ctx.strokeStyle = 'rgba(179,199,205,.16)'
    for (let j = 0; j < 9; j++) {
      path(Array.from({ length: 84 }, (_, i) => project(j * Math.PI / 9, i * tau / 84)), true)
    }
    for (let j = 1; j < 12; j++) {
      if (j !== 6) path(Array.from({ length: 84 }, (_, i) => project(i * tau / 84, tau * (j - 6) / 24)), true)
    }
    ctx.strokeStyle = '#efd4a964'
    for (const r of [1.12, 1.155]) path(Array.from({ length: 120 }, (_, i) => project(i * tau / 120, 0, r)), true)
    for (let i = 0; i < 144; i++) path([project(i * tau / 144, 0, 1.12), project(i * tau / 144, 0, i % 6 ? 1.135 : 1.155)])
  }

  function render(time: number) {
    frame = requestAnimationFrame(render)
    if (time - now < 1000 / 40) return
    now = time
    if (index !== selected()) {
      index = selected()
      drag = null
    }
    if (!drag) {
      goal = -index * quarter + tau * Math.round((heading + index * quarter) / tau)
      const drift = reduce ? 0 : .047 * Math.sin(time * .00049)
      heading += (goal + drift - heading) * (reduce ? 1 : .115)
      pitch += (-.27 + drift * .6 - pitch) * .09
    }
    ctx.clearRect(-340, -340, 680, 680)
    const halo = ctx.createRadialGradient(0, 0, 55, 0, 0, 335)
    halo.addColorStop(0, '#162c3899')
    halo.addColorStop(.64, '#10202d99')
    halo.addColorStop(.67, '#33596950')
    halo.addColorStop(1, '#03070a00')
    ctx.fillStyle = halo
    circle(0, 0, 333, true)
    ctx.strokeStyle = '#d2b98870'
    ctx.lineWidth = 1
    for (const radius of [239, 293, 310, 315]) circle(0, 0, radius, false)
    for (let j = 0; j < 180; j++) {
      ctx.rotate(tau / 180)
      ctx.fillStyle = j % 5 ? '#ecce905a' : '#ecce90b0'
      ctx.fillRect(-.6, 296, 1.2, j % 5 ? 5 : 10)
      if (!(j % 45)) {
        ctx.fillStyle = gold
        ctx.beginPath()
        ctx.moveTo(0, 327)
        ctx.lineTo(4, 313)
        ctx.lineTo(0, 299)
        ctx.lineTo(-4, 313)
        ctx.fill()
      }
    }
    loops()
    for (const star of dust) {
      const p = project(star.a, star.b)
      ctx.fillStyle = p.z > 0 ? '#d8edffc7' : '#d8edff62'
      circle(p.x, p.y, star.r, true)
    }
    points = stars.map(s => project(s.longitude, s.latitude))
    ctx.strokeStyle = '#eecb8138'
    path(points, true)
    for (let k = 0; k < worlds.length; k++) {
      const group = points.slice(k * 7, k * 7 + 7)
      ctx.strokeStyle = k === index ? gold : worlds[k].color + '77'
      ctx.lineWidth = k === index ? 1.4 : .74
      path(group)
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const [i, p] of points.entries()) {
      const active = stars[i].side === index
      const color = active ? gold : worlds[stars[i].side].color
      ctx.globalAlpha = p.z < 0 ? .47 : 1
      ctx.shadowColor = color
      ctx.shadowBlur = active ? 16 : 7
      ctx.fillStyle = color
      circle(p.x, p.y, active ? 4.1 : 2.75, true)
      ctx.shadowBlur = 0
      ctx.strokeStyle = color + '9e'
      if (active) circle(p.x, p.y, 7.5, false)
      ctx.font = `${active ? '600 21' : '500 16'}px Song, serif`
      if (active || Math.abs(p.z) > .47) ctx.fillText(stars[i].name, p.x, p.y + (p.z > 0 ? 26 : -21))
    }
    ctx.globalAlpha = 1
  }

  function start(event: PointerEvent) {
    canvas.setPointerCapture(event.pointerId)
    drag = { x: event.clientX, y: event.clientY, angle: heading, tilt: pitch }
  }

  function move(event: PointerEvent) {
    if (!drag) return
    heading = drag.angle + 5.5 * (event.clientX - drag.x) / size
    pitch = Math.min(1.3, Math.max(-1.3, drag.tilt - 3.2 * (event.clientY - drag.y) / size))
  }

  function finish(event: PointerEvent) {
    if (!drag) return
    const tap = Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6
    drag = null
    if (tap) {
      const rect = canvas.getBoundingClientRect()
      const x = 680 * (event.clientX - rect.left) / size - 340
      const y = 680 * (event.clientY - rect.top) / size - 340
      const hit = points.findIndex(p => Math.hypot(p.x - x, p.y - y) < 24)
      if (hit !== -1) choose(stars[hit].side)
      else choose(wrap(index + (x > 0 ? 1 : -1)))
    } else choose(wrap(Math.round(-heading / quarter) % 4))
  }

  const cancel = () => { drag = null }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  frame = requestAnimationFrame(render)
  canvas.addEventListener('pointerdown', start)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', finish)
  canvas.addEventListener('pointercancel', cancel)
  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    canvas.removeEventListener('pointerdown', start)
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerup', finish)
    canvas.removeEventListener('pointercancel', cancel)
  }
}

export function Atlas({ index, choose }: { index: number; choose: (index: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const selected = useRef(index)
  const current = worlds[index]
  useEffect(() => { selected.current = index }, [index])
  useEffect(() => drawInstrument(canvas.current!, () => selected.current, choose), [choose])

  return (
    <section className="atlas" aria-label="二十八宿星图">
      <div className="atlas-copy" key={current.id}>
        <div className="small-heading"><Ornament />二十八宿<Ornament /></div>
        <h1>{current.direction}方{current.name}</h1>
        <p>古人将天穹分为四方，每方七宿。日月循天而行，四象随四时流转。</p>
        <ol className="mansions flex justify-between">
          {current.mansions.map(name => <li key={name}>{name}</li>)}
        </ol>
      </div>
      <canvas ref={canvas} className="globe" aria-label="拖动旋转星宿仪，或用方向键切换方位" />
    </section>
  )
}