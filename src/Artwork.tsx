import type { CSSProperties } from 'react'
import type { World } from './worlds'

export function Emblem() {
  return <span className="emblem" aria-hidden="true" />
}

export function Brand() {
  return (
    <span className="brand inline-flex items-center">
      <Emblem />
      <span className="brand-type">
        <span>山海纪</span>
        <small>SHANHAI</small>
      </span>
    </span>
  )
}

export function Inscription({ world }: { world: World }) {
  return (
    <h1 className="inscription">
      <span className="sr-only">{world.name}</span>
      <span className="ink" aria-hidden="true" style={{ '--brush': `url('/ink/${world.id}.webp')` } as CSSProperties} />
      <span className="seal" aria-hidden="true">
        <span>{world.direction === '东' ? '東' : world.direction}</span><span>方</span>
      </span>
    </h1>
  )
}

export function Ornament() {
  return (
    <svg className="ornament" viewBox="0 0 75 14" aria-hidden="true" fill="currentColor">
      <path d="m0 7 52-.58 6-2.4L63 7l-5 2.98-6-2.4zm54 0 4 1.75L61.1 7 58 5.25z" fillRule="evenodd" />
      <path d="M61 7q5-1 7-5 1 4 7 5-6 .6-7 5-2-4-7-5" />
    </svg>
  )
}

export function Subtitle({ children }: { children: string }) {
  return (
    <div className="subtitle flex items-center justify-center">
      <Ornament /><span lang="en">{children}</span><Ornament />
    </div>
  )
}

export function ButtonFrame() {
  return (
    <svg className="button-frame" viewBox="0 0 224 58" fill="none" stroke="currentColor" preserveAspectRatio="none" aria-hidden="true">
      <path className="frame-outer" d="M13 2h198c0 5 4 10 10 10v34c-6 0-10 5-10 10H13C13 51 9 46 3 46V12C9 12 13 7 13 2Z" />
      <path opacity=".45" strokeWidth=".75" d="M16 5h192q2 8 10 10v28q-8 2-10 10H16Q14 45 6 43V15q8-2 10-10Z" />
      <path strokeWidth="1.4" d="M28 2H13A10 10 0 0 1 3 12v8m193-18h15a10 10 0 0 0 10 10v8M28 56H13A10 10 0 0 0 3 46v-8m193 18h15a10 10 0 0 1 10-10v-8" />
      <path stroke="none" fill="currentColor" d="M3 24q1 4 3 5-2 1-3 5-1-4-3-5 2-1 3-5Zm218 0q1 4 3 5-2 1-3 5-1-4-3-5 2-1 3-5Z" />
    </svg>
  )
}

export function PlayIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" width="1em" height="1em" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.5 2 18 10 4.5 18Z" />
    </svg>
  )
}

export function CloseIcon() {
  return (
    <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="m4 4 16 16M4 20 20 4" />
    </svg>
  )
}

export function ScreenIcon({ expanded }: { expanded: boolean }) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" strokeWidth="1.6" stroke="currentColor" aria-hidden="true">
      <path d={expanded ? 'M3 9H9V3M21 9H15V3M3 15H9V21M21 15H15V21' : 'M3 9V3H9M15 3H21V9M3 15V21H9M15 21H21V15'} />
    </svg>
  )
}

export function Arrow({ previous = false }: { previous?: boolean }) {
  return (
    <svg className={previous ? 'reverse' : ''} viewBox="0 0 32 20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 10h27m-7.8-7c1.7 2.8 4.4 5.4 8 7-3.6 1.6-6.3 4.2-8 7" />
    </svg>
  )
}

export function DirectionRing({ previous = false }: { previous?: boolean }) {
  return (
    <>
      <svg className="arrow-rim" viewBox="0 0 52 52" fill="none" stroke="currentColor" strokeWidth=".85" aria-hidden="true">
        <circle cx="26" cy="26" r="24" opacity=".63" />
        <path d="M2 19A25 25 0 0 1 19 2M33 50a25 25 0 0 0 17-17" strokeWidth="1.4" />
      </svg>
      <Arrow previous={previous} />
    </>
  )
}

export function MouseIcon() {
  return (
    <svg className="wheel" viewBox="0 0 18 28" stroke="currentColor" fill="none" strokeWidth="1.3" aria-hidden="true">
      <rect x="1.7" y="1.7" width="14.6" height="24.6" rx="7.3" />
      <path d="M9 7v4" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}