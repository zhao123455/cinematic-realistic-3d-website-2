import { useEffect, useLayoutEffect, useRef } from 'react'
import { worlds } from '../worlds'
import type { StageInput } from './framing'
import { createProjector } from './projector'
import { createTheatre } from './theatre'

export function Stage(props: StageInput) {
  const element = useRef<HTMLCanvasElement>(null)
  const input = useRef(props)
  const world = worlds[props.index]
  useLayoutEffect(() => { input.current = props })

  useEffect(() => {
    let dispose: (() => void) | undefined
    const frame = requestAnimationFrame(() => {
      const canvas = element.current
      const read = () => input.current
      if (canvas) dispose = createTheatre(canvas, read) ?? createProjector(canvas, read)
    })
    return () => {
      cancelAnimationFrame(frame)
      dispose?.()
    }
  }, [])

  return (
    <div className="stage" data-world={world.id} aria-hidden="true">
      <div className="projection">
        <img
          className="poster" key={world.id} alt="" fetchPriority="high"
          src={`/worlds/${world.id}.webp`}
          srcSet={`/worlds/${world.id}.webp 1920w, /worlds/${world.id}-4k.webp 3840w`}
          sizes="(min-aspect-ratio: 16/9) 124vw, 220vh"
        />
        <canvas ref={element} />
      </div>
      <div className="vignette" />
    </div>
  )
}