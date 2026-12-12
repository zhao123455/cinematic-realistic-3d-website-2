import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { Atlas } from './Atlas'
import { Arrow, Brand, ButtonFrame, DirectionRing, Emblem, Inscription, MouseIcon, PlayIcon, Subtitle } from './Artwork'
import { type Film, Player, togglePlay, Tools } from './Playback'
import { Stage } from './scene/Stage'
import { useSound } from './scene/sound'
import { filmDuration, type Section, sections, shotDuration, twoDigits, type World, worlds, wrap } from './worlds'

function Hero({ world, watch }: { world: World; watch: () => void }) {
  return (
    <section className="hero" aria-label={`${world.name}：${world.description}`}>
      <div className="hero-copy" key={world.id}>
        <Inscription world={world} />
        <Subtitle>{world.title}</Subtitle>
        <p className="verse">{world.line}</p>
      </div>
      <button type="button" className="primary inline-flex items-center justify-center" onClick={watch}>
        <ButtonFrame />
        <PlayIcon filled />
        <span>沉浸观赏</span>
      </button>
    </section>
  )
}

function Book({ world, explore }: { world: World; explore: () => void }) {
  return (
    <section className="book">
      <div className="book-body" key={world.id}>
        <Inscription world={world} />
        <h2>{world.direction}方七宿<i />五行属{world.element}<i />主{world.season}</h2>
        <p>{world.story}</p>
        <p>{world.lore}</p>
      </div>
      <button className="text-link inline-flex items-center" onClick={explore}>查看星宿图<Arrow /></button>
    </section>
  )
}

function About({ home }: { home: () => void }) {
  return (
    <section className="about flex flex-col items-center text-center">
      <Emblem />
      <h1>山海纪</h1>
      <Subtitle>Shanhai</Subtitle>
      <p>古人仰观星空，将二十八宿连成四象。<br />青龙、朱雀、白虎、玄武，各守一方，也各主一季。</p>
      <p>在这卷山海之间，跟随一位身系赤巾的行者，<br />从东方的第一声春雷，走到北方的冬夜。</p>
      <button className="text-link inline-flex items-center" onClick={home}>返回首页<Arrow /></button>
    </section>
  )
}

interface NavigationProps {
  index: number
  choose: (index: number) => void
  atlas: boolean
}

function Navigation({ index, choose, atlas }: NavigationProps) {
  return (
    <footer className="scene-nav flex items-center justify-between" aria-label="场景切换">
      <div className="counter flex items-center">
        <span className="counter-now" key={index}>{twoDigits(index + 1)}</span>
        <div className="track relative flex items-center justify-between">
          <div className="track-line"><i style={{ transform: `scaleX(${index / (worlds.length - 1)})` }} /></div>
          {worlds.map(({ id, name }, i) => (
            <button key={id} title={name} aria-label={`切换到${name}`} aria-current={index === i} onClick={() => choose(i)}>
              <span />
            </button>
          ))}
        </div>
        <span className="counter-end">{twoDigits(worlds.length)}</span>
      </div>
      <div className="hint flex items-center" aria-hidden="true">
        <MouseIcon />{atlas ? '拖动旋转' : '滚动切换'}
      </div>
      <div className="arrows flex items-center">
        <button className="arrow prev" aria-label="上一幕" title="上一幕" onClick={() => choose(wrap(index - 1))}><DirectionRing previous /></button>
        <button className="arrow" aria-label="下一幕" title="下一幕" onClick={() => choose(wrap(index + 1))}><DirectionRing /></button>
      </div>
    </footer>
  )
}

export default function App() {
  const [section, setSection] = useState<Section>('home')
  const [index, setIndex] = useState(0)
  const [film, setFilm] = useState<Film | null>(null)
  const [full, setFull] = useState(false)
  const [clean, setClean] = useState(false)
  const [menu, setMenu] = useState(false)
  const gesture = useRef<{ x: number; y: number } | null>(null)
  const soundChoice = useRef<boolean | undefined>(undefined)
  const chapter = film ? Math.min(worlds.length - 1, Math.floor(film.time / shotDuration)) : 0
  const active = wrap(index + chapter)
  const shot = film ? film.time / shotDuration - chapter : null
  const paused = film?.playing === false
  const inFilm = film !== null
  const world = worlds[active]
  const { enabled, setSound } = useSound(active, paused)

  const visit = useCallback((next: Section) => {
    setMenu(false)
    setSection(next)
  }, [])

  const startFilm = () => {
    setFilm({ playing: true, time: 0 })
    if (soundChoice.current === undefined) setSound(true)
  }
  const closeFilm = useCallback(() => {
    setFilm(null)
    setIndex(active)
    setClean(false)
    if (soundChoice.current === undefined) setSound(false)
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.primary')?.focus({ preventScroll: true }))
  }, [active, setSound])

  const toggleFull = useCallback(async () => {
    if (clean) return setClean(false)
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      // Some mobile browsers and embedded previews block the fullscreen API.
      setClean(true)
    }
  }, [clean])

  const tools = {
    enabled, expanded: full || clean, onExpand: toggleFull,
    onSound: () => {
      soundChoice.current = !enabled
      setSound(!enabled)
    },
  }

  useEffect(() => {
    const onFullscreen = () => setFull(Boolean(document.fullscreenElement))
    const mobile = window.matchMedia('(max-width: 745px), (max-aspect-ratio: 9/10)')
    const closeMenu = () => setMenu(false)
    const warm = window.setTimeout(() => {
      for (const { id } of worlds.slice(1)) {
        for (const path of [`ink/${id}`, `worlds/${id}`, `worlds/${id}-relief`]) {
          const image = new Image()
          image.fetchPriority = 'low'
          if (path.startsWith('ink/')) image.crossOrigin = 'anonymous'
          image.src = `/${path}.webp`
        }
      }
    }, 1400)
    document.addEventListener('fullscreenchange', onFullscreen)
    mobile.addEventListener('change', closeMenu)
    return () => {
      window.clearTimeout(warm)
      document.removeEventListener('fullscreenchange', onFullscreen)
      mobile.removeEventListener('change', closeMenu)
    }
  }, [])

  useEffect(() => {
    let delta = 0, lastWheel = 0, switched = -1000
    function wheel(event: WheelEvent) {
      if (inFilm || menu || section === 'about' || event.ctrlKey) return
      const now = performance.now()
      const value = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX
      if (now - lastWheel > 180) delta = 0
      lastWheel = now
      if (now - switched < 1000) return
      delta += value * (event.deltaMode === 1 ? 24 : 1)
      if (Math.abs(delta) < 32) return
      const step = Math.sign(delta)
      setIndex(i => wrap(i + step))
      switched = now
      delta = 0
    }
    window.addEventListener('wheel', wheel, { passive: true })
    return () => window.removeEventListener('wheel', wheel)
  }, [inFilm, menu, section])

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'Escape') {
        if (menu) setMenu(false)
        else if (clean) setClean(false)
        else if (inFilm) closeFilm()
        else visit('home')
        return
      }
      if (menu || event.target instanceof HTMLInputElement) return
      const step = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 0
      if (step) {
        event.preventDefault()
        if (inFilm) setFilm(f => f && { ...f, time: Math.min(filmDuration, Math.max(0, f.time + step * 5)) })
        else if (section !== 'about') setIndex(i => wrap(i + step))
      }
      if (event.code === 'Space' && inFilm && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault()
        if (!event.repeat) setFilm(f => f && togglePlay(f))
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [menu, clean, inFilm, closeFilm, section, visit])

  const drag = (event: PointerEvent<HTMLElement>) => {
    if (!event.isPrimary || inFilm || menu || section === 'about' || (event.target as HTMLElement).closest('button, input, .globe')) return
    gesture.current = { x: event.clientX, y: event.clientY }
  }
  const swipe = (event: PointerEvent<HTMLElement>) => {
    if (!gesture.current) return
    const dx = gesture.current.x - event.clientX
    const dy = gesture.current.y - event.clientY
    const total = Math.abs(dx) >= Math.abs(dy) ? dx : dy
    if (Math.abs(total) > 48) setIndex(i => wrap(i + Math.sign(total)))
    gesture.current = null
  }

  return (
    <div
      className={`experience relative isolate overflow-hidden select-none section-${section} ${inFilm ? 'cinema' : ''} ${menu ? 'menu-open' : ''} ${clean ? 'clean' : ''}`}
      onPointerDown={drag} onPointerUp={swipe} onPointerCancel={() => { gesture.current = null }}
    >
      <Stage index={active} shot={shot} paused={paused} covered={!clean && (section === 'atlas' || section === 'about' || menu)} />
      {film ? (
        <Player film={film} shot={shot!} setFilm={setFilm} world={world} close={closeFilm} tools={tools} />
      ) : clean ? (
        <button className="tool exit-clean" onClick={toggleFull} aria-label="退出全屏"><Arrow previous /></button>
      ) : (
        <>
          <header className="site-head flex items-center justify-between">
            <button className="home-link flex items-center" onClick={() => visit('home')} aria-label="山海纪首页"><Brand /></button>
            <nav className="main-nav flex items-center" aria-label="主导航" id="navigation">
              {sections.map(({ id, name }) => (
                <button key={id} aria-current={id === section ? 'page' : undefined} onClick={() => visit(id)}>{name}<i /></button>
              ))}
            </nav>
            <div className="head-actions flex items-center">
              <Tools {...tools} />
              <button type="button" className="tool menu-toggle" aria-label={menu ? '关闭菜单' : '打开菜单'} aria-controls="navigation" aria-expanded={menu} onClick={() => setMenu(open => !open)}>
                <i /><i />
              </button>
            </div>
          </header>
          <main className="content" inert={menu}>
            <div aria-live="polite" className="sr-only">{section !== 'about' && world.name}</div>
            {section === 'home' && <Hero world={world} watch={startFilm} />}
            {section === 'book' && <Book world={world} explore={() => visit('atlas')} />}
            {section === 'atlas' && <Atlas index={index} choose={setIndex} />}
            {section === 'about' && <About home={() => visit('home')} />}
          </main>
          {section !== 'about' && !menu && <Navigation index={index} choose={setIndex} atlas={section === 'atlas'} />}
        </>
      )}
    </div>
  )
}