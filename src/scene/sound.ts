import { useCallback, useEffect, useRef, useState } from 'react'
import { worlds } from '../worlds'

const motifs = [
  [2, 3, 4.5, 4, 3, 2.25, 2, 1.5],
  [2, 3, 3.375, 4, 6, 4, 3.375, 3],
  [4, 3, 2.25, 2, 1.5, 2, 3, 2.25],
  [3, 2, 1.5, 3, 4.5, 4, 3, 2],
]

// The instrument is built only in a user gesture. Nothing downloads or autoplays.
class Soundscape {
  private ctx = new AudioContext()
  private master = this.ctx.createGain()
  private echo = this.ctx.createDelay(2)
  private wind = this.ctx.createBiquadFilter()
  private drone: OscillatorNode[] = []
  private index = -1
  private beat = 0
  private interval = 0
  private suspend = 0

  constructor() {
    const ctx = this.ctx
    this.master.gain.value = 0
    this.master.connect(ctx.destination)
    this.echo.delayTime.value = .57
    const decay = ctx.createGain()
    decay.gain.value = .37
    const damp = ctx.createBiquadFilter()
    damp.frequency.value = 1350
    this.echo.connect(damp).connect(decay).connect(this.echo)
    decay.connect(this.master)

    const bed = ctx.createBuffer(2, ctx.sampleRate * 8, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const track = bed.getChannelData(c)
      let last = 0
      for (let i = 0; i < track.length; i++) {
        last = .987 * last + .054 * (Math.random() * 2 - 1)
        track[i] = last
      }
    }
    const breeze = ctx.createBufferSource()
    breeze.buffer = bed
    breeze.loop = true
    this.wind.type = 'bandpass'
    this.wind.Q.value = .53
    const air = ctx.createGain()
    air.gain.value = .48
    breeze.connect(this.wind).connect(air).connect(this.master)
    breeze.start()

    const swell = ctx.createOscillator()
    const mod = ctx.createGain()
    swell.frequency.value = .092
    mod.gain.value = .23
    swell.connect(mod).connect(air.gain)
    swell.start()
    this.drone = [.13, .065, .053, .036, .022].map((volume, i) => {
      const osc = ctx.createOscillator()
      const level = ctx.createGain()
      level.gain.value = volume
      osc.detune.value = i % 2 ? 3.5 : -2.6
      osc.connect(level).connect(this.master)
      osc.start()
      return osc
    })
  }

  private chime(frequency: number, offset: number, level: number) {
    const ctx = this.ctx
    const start = ctx.currentTime + offset
    const pan = ctx.createStereoPanner()
    pan.pan.value = Math.sin(this.beat * 2.4) * .46
    pan.connect(this.echo)
    pan.connect(this.master)
    for (const [partial, amplitude, length] of [[1, 1, 5.6], [2.001, .39, 3.5], [3.009, .22, 1.6], [5.027, .085, .7]]) {
      const osc = ctx.createOscillator()
      const envelope = ctx.createGain()
      envelope.connect(pan)
      envelope.gain.setValueAtTime(0, start)
      envelope.gain.linearRampToValueAtTime(level * amplitude, start + .042)
      envelope.gain.exponentialRampToValueAtTime(.00005, start + length)
      osc.frequency.setValueAtTime(frequency * partial * 1.006, start)
      osc.frequency.exponentialRampToValueAtTime(frequency * partial, start + .27)
      osc.connect(envelope)
      osc.start(start)
      osc.stop(start + length)
    }
  }

  private playNote = () => {
    const root = worlds[this.index].note
    const pattern = motifs[this.index]
    const semitone = pattern[this.beat % pattern.length]
    this.chime(root * semitone * 2, 0, .12)
    if (this.beat % 3 === 0) this.chime(root * pattern[(this.beat + 1) % pattern.length], .82, .067)
    this.beat++
  }

  play(index: number) {
    clearTimeout(this.suspend)
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    const now = this.ctx.currentTime
    const initial = this.index === -1
    const base = worlds[index].note
    this.master.gain.setTargetAtTime(.55, now, initial ? .54 : .23)
    if (index === this.index && this.interval) return
    this.index = index
    this.beat = 0
    this.drone.forEach((voice, i) => {
      const freq = base * [1, .5, 1.5, 2, 3][i]
      voice.frequency.setTargetAtTime(freq, now, initial ? .001 : .21)
    })
    this.wind.frequency.setTargetAtTime([290, 130, 760, 435][index], now, .5)
    clearInterval(this.interval)
    this.interval = window.setInterval(this.playNote, 3000)
    this.playNote()
  }

  pause() {
    clearInterval(this.interval)
    clearTimeout(this.suspend)
    this.interval = 0
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, .08)
    this.suspend = window.setTimeout(() => void this.ctx.suspend(), 520)
  }

  dispose() {
    clearInterval(this.interval)
    clearTimeout(this.suspend)
    void this.ctx.close()
  }
}

export function useSound(index: number, paused: boolean) {
  const [enabled, setEnabled] = useState(false)
  const audio = useRef<Soundscape | null>(null)
  const setSound = useCallback((play: boolean) => {
    if (play && !audio.current) {
      if (typeof AudioContext === 'undefined') return
      audio.current = new Soundscape()
    }
    setEnabled(play)
  }, [])

  useEffect(() => {
    function sync() {
      if (enabled && !paused && !document.hidden) audio.current?.play(index)
      else audio.current?.pause()
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [enabled, paused, index])

  useEffect(() => () => audio.current?.dispose(), [])
  return { enabled, setSound }
}