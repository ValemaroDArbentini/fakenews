// 📄 Назначение: Поле 11×17 в стиле «монитор студии»: фон клеток + слова как объёмные литеры (позиция по координатам →
//    плавные сдвиги, падение с «приземлением», подъём слоя), призрак сдвига, эффекты сгорания (вспышка, осколки букв,
//    плашка-заголовок, +очки); Путь: /ui/src/components/Board.tsx
import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { BurnedRow, Figure } from '../api/api'

export const COLS = 11
export const ROWS = 17
export const DANGER_ROW = 14
export const PITCH = '(var(--tile-size) + 2px)'
export const CASCADE_DELAY = 450 // мс между волнами каскада

export const parse = (c: string) => ({ x: c.charCodeAt(0) - 64, y: parseInt(c.slice(1), 10) })
export const litClass = (len: number) => `lit lit-${Math.min(5, Math.max(1, len))}`

const left = (x: number) => `calc(${x - 1} * ${PITCH} + 2px)`
const top = (y: number) => `calc(${ROWS - y} * ${PITCH} + 2px)`
const width = (len: number) => `calc(${len} * ${PITCH} - 2px)`
const MOVE_TRANSITION = 'left 170ms cubic-bezier(.2,.9,.3,1.25), top 300ms cubic-bezier(.45,0,.85,.55), opacity 200ms'

type Props = {
  figures: Figure[], selected: string, offset: number, freshIds: Set<string>, landIds: Set<string>, burnBands: BurnedRow[],
  hintId: string, danger: boolean, busy: boolean, gridRef: React.RefObject<HTMLDivElement>,
  onPointerDown: React.PointerEventHandler<HTMLDivElement>, onPointerMove: React.PointerEventHandler<HTMLDivElement>,
  onPointerUp: React.PointerEventHandler<HTMLDivElement>
}

export function Board({ figures, selected, offset, freshIds, landIds, burnBands, hintId, danger, busy, gridRef, onPointerDown, onPointerMove, onPointerUp }: Props) {
  const { t } = useTranslation()
  const rowFill = new Array(ROWS + 1).fill(0)
  for (const f of figures) for (const c of f.blockCoords) rowFill[parse(c).y]++
  const sel = figures.find(f => f.id === selected)

  return (
    <div className="flex items-start gap-2">
      <div ref={gridRef} role="application" aria-label={t('board_label')}
           className={`monitor relative touch-none select-none ${danger ? 'is-danger' : ''} ${busy ? 'cursor-wait' : ''}`}
           style={{ width: `calc(${COLS} * ${PITCH} + 2px)`, height: `calc(${ROWS} * ${PITCH} + 2px)` }}
           onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
        {/* Фон клеток */}
        <div className="absolute inset-[2px] grid grid-cols-11 gap-[2px]" aria-hidden>
          {Array.from({ length: ROWS * COLS }, (_, i) => {
            const y = ROWS - Math.floor(i / COLS)
            return <div key={i} data-cell className={`tile cell ${y >= DANGER_ROW ? 'danger' : ''}`} />
          })}
        </div>
        {/* Граница опасной зоны */}
        <div aria-hidden className="absolute left-0 right-0 border-t border-dashed border-rose-500/60 pointer-events-none"
             style={{ top: `calc(${ROWS - DANGER_ROW + 1} * ${PITCH} + 1px)` }} />

        {/* Призрак: куда встанет выбранное слово */}
        {sel && offset !== 0 ? (() => { const p = parse(sel.blockCoords[0]); return (
          <div className="ghost absolute pointer-events-none z-[1]"
               style={{ left: left(p.x + offset), top: top(p.y), width: width(sel.blockCoords.length), height: 'var(--tile-size)', transition: 'left 120ms ease-out' }} aria-hidden />
        ) })() : null}

        {/* Слова */}
        {figures.map(f => {
          const p = parse(f.blockCoords[0])
          const len = f.blockCoords.length
          const isSel = f.id === selected
          const anim = freshIds.has(f.id) ? 'animate-[risein_420ms_cubic-bezier(.2,1.3,.4,1)]'
            : landIds.has(f.id) ? 'animate-[land_260ms_ease-out_300ms]'
            : f.id === hintId ? 'animate-[hintpulse_900ms_ease-in-out_3]' : ''
          return (
            <div key={f.id} data-fig={f.id} role="button" aria-pressed={isSel} aria-label={f.word}
                 className={`${litClass(f.word.length)} absolute flex cursor-grab motion-reduce:transition-none origin-bottom
                   ${anim} ${isSel ? 'is-selected z-[2]' : ''} ${isSel && offset !== 0 ? 'is-planned' : ''}`}
                 style={{ left: left(p.x), top: top(p.y), width: width(len), height: 'var(--tile-size)', transition: `${MOVE_TRANSITION}, transform 120ms, box-shadow 150ms` }}>
              {f.blockCoords.map((_, i) => (
                <span key={i} className="font-type flex-1 flex items-center justify-center pointer-events-none uppercase leading-none"
                      style={{ fontSize: 'calc(var(--tile-size) * 0.5)' }}>{f.word[i] ?? '·'}</span>
              ))}
            </div>
          )
        })}

        {/* Сгоревшие ряды */}
        {burnBands.map((b, i) => <BurnFx key={`${b.id}-${i}`} band={b} breaking={t('breaking')} />)}
      </div>

      {/* Заполненность строк — LED-индикатор */}
      <div className="flex flex-col gap-[2px] py-[2px] select-none" aria-hidden>
        {Array.from({ length: ROWS }, (_, i) => ROWS - i).map(y => {
          const n = rowFill[y], hot = n >= COLS - 1
          return (
            <div key={y} className="h-[var(--tile-size)] w-2 flex items-center">
              <div className="w-full rounded-full overflow-hidden bg-black/30 relative" style={{ height: 'calc(var(--tile-size) - 4px)' }}>
                <div className={`absolute bottom-0 left-0 right-0 transition-[height] duration-300 rounded-full ${hot ? 'bg-lime-400 shadow-[0_0_8px_2px_rgba(163,230,53,.8)]' : y >= DANGER_ROW && n ? 'bg-rose-500' : 'bg-indigo-400/70'}`}
                     style={{ height: `${(n / COLS) * 100}%` }} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Эффект сгорания ряда: белая вспышка, буквы разлетаются осколками, въезжает плашка «СРОЧНО» с заголовком, всплывают очки
function BurnFx({ band, breaking }: { band: BurnedRow, breaking: string }) {
  const delay = (band.cascade - 1) * CASCADE_DELAY
  const shards = useMemo(() => {
    const out: { ch: string, x: number, len: number, dx: number, dy: number, rot: number, dur: number, d: number }[] = []
    let x = 1
    for (const w of band.phrase.split(/\s+/).filter(Boolean)) {
      for (const ch of w) {
        if (x > COLS) break
        const side = (x - 6) / 5
        out.push({
          ch, x, len: w.length,
          dx: side * 90 + (Math.random() - .5) * 120,
          dy: -(60 + Math.random() * 160),
          rot: (Math.random() - .5) * 540,
          dur: 700 + Math.random() * 400,
          d: delay + Math.abs(x - 6) * 18,
        })
        x++
      }
    }
    return out
  }, [band, delay])

  return (
    <div aria-hidden className="pointer-events-none">
      {shards.map((s, i) => (
        <div key={i} className={`${litClass(s.len)} shard z-[4]`}
             style={{ left: left(s.x), top: top(band.y), width: 'var(--tile-size)', height: 'var(--tile-size)',
               ['--dx' as any]: `${s.dx}px`, ['--dy' as any]: `${s.dy}px`, ['--rot' as any]: `${s.rot}deg`,
               ['--dur' as any]: `${s.dur}ms`, ['--delay' as any]: `${s.d}ms`, opacity: 0 }}>
          <span className="font-type uppercase leading-none" style={{ fontSize: 'calc(var(--tile-size) * 0.5)' }}>{s.ch}</span>
        </div>
      ))}
      <div className="flash-row z-[5]" style={{ top: top(band.y), height: 'var(--tile-size)', ['--delay' as any]: `${delay}ms` }} />
      <div className="chyron z-[6]" style={{ top: `calc(${top(band.y)} - var(--tile-size) * .25)`, height: 'calc(var(--tile-size) * 1.5)', ['--delay' as any]: `${delay + 150}ms` }}>
        <span className="font-display font-black uppercase text-white bg-[#e11d48] px-2 flex items-center text-[10px] tracking-wider">
          <span className="live-dot mr-1">●</span>{breaking}
        </span>
        <span className="font-paper font-bold flex-1 min-w-0 bg-white text-neutral-900 px-2 flex items-center overflow-hidden text-ellipsis"
              style={{ fontSize: 'calc(var(--tile-size) * .55)' }}>{band.phrase}</span>
      </div>
      <div className="score-pop absolute right-1 z-[7] text-lg" style={{ top: `calc(${top(band.y)} - var(--tile-size) * 1.2)`, animationDelay: `${delay + 250}ms`, opacity: 0 }}>
        +{band.score}
      </div>
    </div>
  )
}
