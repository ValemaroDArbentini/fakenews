// 📄 Назначение: Экранные эффекты поверх игры: крик («ДВОЙНОЙ ВЫПУСК!»), штамп «В ЭФИРЕ», конфетти из газетных обрывков,
//    красная сирена в опасной зоне; Путь: /ui/src/components/Fx.tsx
import React, { useMemo } from 'react'

export type Shout = { id: number, text: string, sub?: string, kind?: 'shout' | 'stamp' }

export function ShoutLayer({ shout }: { shout: Shout | null }) {
  if (!shout) return null
  return (
    <div aria-hidden className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center px-4">
      {shout.kind === 'stamp'
        ? <div key={shout.id} className="stamp text-3xl sm:text-4xl" style={{ opacity: 0 }}>{shout.text}</div>
        : (
          <div key={shout.id} className="text-center" style={{ marginTop: '-12vh' }}>
            <div className="shout text-[clamp(28px,9vw,56px)] leading-none">{shout.text}</div>
            {shout.sub ? <div className="shout-sub mt-3 text-base max-w-[90vw] mx-auto">{shout.sub}</div> : null}
          </div>
        )}
    </div>
  )
}

const CONFETTI_COLORS = ['#ffc531', '#ff2d55', '#22d3ee', '#a3e635', '#c4b5fd', '#f6f1e4', '#f6f1e4']

export function Confetti({ burst }: { burst: number }) {
  const pieces = useMemo(() => Array.from({ length: burst ? 70 : 0 }, (_, i) => ({
    left: Math.random() * 100,
    dx: (Math.random() - .5) * 200,
    rot: (Math.random() - .5) * 1440,
    dur: 1800 + Math.random() * 1600,
    delay: Math.random() * 400,
    w: 6 + Math.random() * 10,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  })), [burst])
  if (!burst) return null
  return (
    <div aria-hidden key={burst}>
      {pieces.map((p, i) => (
        <span key={i} className="confetti" style={{
          left: `${p.left}vw`, width: p.w, height: p.w * 1.3, background: p.color,
          ['--dx' as any]: `${p.dx}px`, ['--rot' as any]: `${p.rot}deg`, ['--dur' as any]: `${p.dur}ms`, ['--delay' as any]: `${p.delay}ms`,
          borderRadius: i % 3 === 0 ? '50%' : 2,
        }} />
      ))}
    </div>
  )
}

export function Siren({ on }: { on: boolean }) {
  return on ? <div aria-hidden className="siren" /> : null
}
