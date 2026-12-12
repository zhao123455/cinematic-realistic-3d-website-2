import { useEffect, useRef, useState, type CSSProperties, type Dispatch, type SetStateAction } from 'react'
import { CloseIcon, PlayIcon, ScreenIcon } from './Artwork'
import { type World, filmDuration, twoDigits } from './worlds'

export interface ToolsProps {
  enabled: boolean
  onSound: () => void
  expanded: boolean
  onExpand: () => void
}

export function Tools({ enabled, onSound, expanded, onExpand }: ToolsProps) {
  const audioLabel = enabled ? '关闭声音' : '开启声音'
  const fullLabel = expanded ? '退出全屏' : '全屏显示'
  return (
    <div className="tools flex items-center">
      <button type="button" className="sound tool" onClick={onSound} title={audioLabel} aria-label={audioLabel} aria-pressed={enabled}>
        <span aria-hidden="true" className="waveform"><i /><i /><i /><i /><i /><i /><i /></span>
      </button>
      <span className="divider" />
      <button type="button" className="tool expand" onClick={onExpand} title={fullLabel} aria-label={fullLabel} aria-pressed={expanded}>
        <ScreenIcon expanded={expanded} />
      </button>
    </div>
  )
}

export interface Film {
  playing: boolean
  time: number
}

export const togglePlay = (film: Film): Film => ({
  playing: !film.playing,
  time: film.time >= filmDuration ? 0 : film.time,
})

interface PlayerProps {
  film: Film
  shot: number
  setFilm: Dispatch<SetStateAction<Film | null>>
  world: World
  close: () => void
  tools: ToolsProps
}

export function Player({ film, setFilm, shot, world, close, tools }: PlayerProps) {
  const { playing, time } = film
  const [hidden, setHidden] = useState(false)
  const container = useRef<HTMLElement>(null)
  const finished = time >= filmDuration
  const half = shot >= .5 ? 1 : 0
  const opacity = Math.min(1, (shot - half / 2) * 9, (.5 + half / 2 - shot) * 10)
  const toggle = () => setFilm(togglePlay(film))

  useEffect(() => { container.current?.focus() }, [])
  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    let raf = 0
    const reset = () => { last = performance.now() }
    function tick(now: number) {
      raf = requestAnimationFrame(tick)
      if (document.hidden || now - last < 1000 / 40) return
      const dt = (now - last) / 1000
      last = now
      setFilm(data => {
        if (!data?.playing) return data
        const time = Math.min(filmDuration, data.time + dt)
        return { time, playing: time < filmDuration }
      })
    }
    raf = requestAnimationFrame(tick)
    document.addEventListener('visibilitychange', reset)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [playing, setFilm])

  useEffect(() => {
    let timer = 0
    const wake = () => {
      setHidden(false)
      clearTimeout(timer)
      if (playing) timer = window.setTimeout(() => setHidden(true), 3600)
    }
    wake()
    window.addEventListener('pointermove', wake)
    window.addEventListener('pointerdown', wake)
    window.addEventListener('keydown', wake)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [playing])

  const buttonLabel = playing ? '暂停' : finished ? '重新播放' : '继续播放'
  return (
    <section ref={container} className={`player ${hidden && playing ? 'idle' : ''}`} tabIndex={-1} aria-label="四象之境沉浸观赏">
      <div className="film-screen" onClick={toggle} />
      <div className="film-head flex items-center justify-between">
        <p>山海纪<span />{world.name}</p>
        <button className="tool" aria-label="退出观赏" title="退出观赏" onClick={close}><CloseIcon /></button>
      </div>
      <p className="caption" style={{ opacity }}>{world.script[half]}</p>
      <div className="film-bar flex items-center">
        <button className="tool" title={buttonLabel} aria-label={buttonLabel} onClick={toggle}>
          {playing ? <span className="pause-icon" /> : <PlayIcon filled />}
        </button>
        <time>00:{twoDigits(Math.floor(time))}</time>
        <input
          aria-label="播放进度" aria-valuetext={`00:${twoDigits(Math.floor(time))} / 00:${twoDigits(filmDuration)}`}
          type="range" min="0" step="0.1" max={filmDuration} value={time}
          style={{ '--time': `${100 * time / filmDuration}%` } as CSSProperties}
          onChange={event => setFilm({ playing, time: event.target.valueAsNumber })}
        />
        <time>00:{twoDigits(filmDuration)}</time>
        <Tools {...tools} />
      </div>
    </section>
  )
}