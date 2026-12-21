// 📄 Назначение: Короткие синтезированные звуки (WebAudio, без файлов) + включение/выключение; Путь: /ui/src/lib/sfx.ts
import { useEffect, useState } from 'react'

const SOUND_KEY = 'fakenews.sound'
let enabled = localStorage.getItem(SOUND_KEY) !== 'off'
let ctx: AudioContext | null = null

function ac(): AudioContext | null {
  if (!enabled) return null
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch { return null }
}

type Tone = { f: number, to?: number, t?: number, d: number, type?: OscillatorType, v?: number }
function tone(c: AudioContext, { f, to, t = 0, d, type = 'sine', v = .15 }: Tone) {
  const o = c.createOscillator(), g = c.createGain()
  const t0 = c.currentTime + t
  o.type = type
  o.frequency.setValueAtTime(f, t0)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + d)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(v, t0 + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
  o.connect(g).connect(c.destination)
  o.start(t0); o.stop(t0 + d + 0.02)
}
function noise(c: AudioContext, { t = 0, d, v = .12, from = 2000, to = 200 }: { t?: number, d: number, v?: number, from?: number, to?: number }) {
  const len = Math.floor(c.sampleRate * d)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
  const t0 = c.currentTime + t
  src.buffer = buf
  f.type = 'bandpass'; f.Q.value = 1.2
  f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + d)
  g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
  src.connect(f).connect(g).connect(c.destination)
  src.start(t0)
}

export type Sfx = 'select' | 'step' | 'move' | 'blocked' | 'layer' | 'burn' | 'level' | 'over' | 'start'

// level — сила эффекта (число рядов/каскад), повышает тон
export function sfx(kind: Sfx, level = 1) {
  const c = ac(); if (!c) return
  const k = Math.pow(2, Math.min(6, level - 1) / 12 * 2) // +тон за ряд
  switch (kind) {
    case 'select': tone(c, { f: 660, d: .05, type: 'triangle', v: .06 }); break
    case 'step': tone(c, { f: 520, d: .035, type: 'square', v: .025 }); break
    case 'move': tone(c, { f: 300, to: 180, d: .09, type: 'triangle', v: .12 }); noise(c, { d: .08, v: .05, from: 1200, to: 300 }); break
    case 'blocked': tone(c, { f: 140, to: 90, d: .14, type: 'sawtooth', v: .07 }); break
    case 'layer': tone(c, { f: 70, to: 45, d: .28, type: 'sine', v: .22 }); noise(c, { d: .25, v: .05, from: 400, to: 80 }); break
    case 'burn': {
      noise(c, { d: .45, v: .16, from: 600, to: 5000 })
      const base = 523 * k;
      [0, 4, 7, 12].forEach((s, i) => tone(c, { f: base * Math.pow(2, s / 12), t: .06 + i * .07, d: .25, type: 'triangle', v: .09 }))
      break
    }
    case 'level': [0, 4, 7, 12, 16].forEach((s, i) => tone(c, { f: 392 * Math.pow(2, s / 12), t: i * .09, d: .35, type: 'square', v: .05 })); break
    case 'over': [0, -3, -7, -12].forEach((s, i) => tone(c, { f: 330 * Math.pow(2, s / 12), t: i * .16, d: .4, type: 'sawtooth', v: .05 })); break
    case 'start': tone(c, { f: 880, d: .12, type: 'sine', v: .08 }); tone(c, { f: 1320, t: .12, d: .2, type: 'sine', v: .08 }); break
  }
}

export function useSound(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(enabled)
  useEffect(() => { enabled = on; localStorage.setItem(SOUND_KEY, on ? 'on' : 'off') }, [on])
  return [on, (v: boolean) => { enabled = v; setOn(v); if (v) sfx('select') }]
}
