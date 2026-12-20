// 📄 Назначение: Поле 11×17: фон клеток + слова как абсолютные плашки (позиция по координатам → плавные сдвиги,
//    подъём слоя и падение анимируются CSS-переходами), призрак сдвига, вспышки сгоревших рядов; Путь: /ui/src/components/Board.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'
import type { BurnedRow, Figure } from '../api/api'

export const COLS = 11
export const ROWS = 17
export const DANGER_ROW = 14
export const PITCH = '(var(--tile-size) + 2px)'

export const parse = (c: string) => ({ x: c.charCodeAt(0) - 64, y: parseInt(c.slice(1), 10) })

const LEN_STYLE: Record<number, { bg: string, border: string, text: string }> = {
  1: { bg: 'bg-amber-100 dark:bg-amber-900/60',     border: 'border-amber-300 dark:border-amber-700',     text: 'text-amber-800 dark:text-amber-200' },
  2: { bg: 'bg-sky-100 dark:bg-sky-900/60',         border: 'border-sky-300 dark:border-sky-700',         text: 'text-sky-800 dark:text-sky-200' },
  3: { bg: 'bg-emerald-100 dark:bg-emerald-900/60', border: 'border-emerald-300 dark:border-emerald-700', text: 'text-emerald-800 dark:text-emerald-200' },
  4: { bg: 'bg-violet-100 dark:bg-violet-900/60',   border: 'border-violet-300 dark:border-violet-700',   text: 'text-violet-800 dark:text-violet-200' },
  5: { bg: 'bg-rose-100 dark:bg-rose-900/60',       border: 'border-rose-300 dark:border-rose-700',       text: 'text-rose-800 dark:text-rose-200' },
}
export const lenStyle = (len: number) => LEN_STYLE[Math.min(5, Math.max(1, len))]

const left = (x: number) => `calc(${x - 1} * ${PITCH} + 2px)`
const top = (y: number) => `calc(${ROWS - y} * ${PITCH} + 2px)`
const width = (len: number) => `calc(${len} * ${PITCH} - 2px)`

type Props = {
  figures: Figure[], selected: string, offset: number, freshIds: Set<string>, burnBands: BurnedRow[], hintId: string,
  danger: boolean, busy: boolean, gridRef: React.RefObject<HTMLDivElement>,
  onPointerDown: React.PointerEventHandler<HTMLDivElement>, onPointerMove: React.PointerEventHandler<HTMLDivElement>,
  onPointerUp: React.PointerEventHandler<HTMLDivElement>
}

export function Board({ figures, selected, offset, freshIds, burnBands, hintId, danger, busy, gridRef, onPointerDown, onPointerMove, onPointerUp }: Props) {
  const { t } = useTranslation()
  const rowFill = new Array(ROWS + 1).fill(0)
  for (const f of figures) for (const c of f.blockCoords) rowFill[parse(c).y]++
  const sel = figures.find(f => f.id === selected)

  return (
    <div className="flex items-start gap-1">
      <div ref={gridRef} role="application" aria-label={t('board_label')}
           className={`relative overflow-hidden rounded-md touch-none select-none ${danger ? 'bg-rose-200 dark:bg-rose-900/60' : 'bg-neutral-200 dark:bg-neutral-800'} ${busy ? 'cursor-wait' : ''}`}
           style={{ width: `calc(${COLS} * ${PITCH} + 2px)`, height: `calc(${ROWS} * ${PITCH} + 2px)` }}
           onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
        {/* Фон клеток */}
        <div className="absolute inset-[2px] grid grid-cols-11 gap-[2px]" aria-hidden>
          {Array.from({ length: ROWS * COLS }, (_, i) => {
            const y = ROWS - Math.floor(i / COLS)
            return <div key={i} data-cell className={`tile ${y >= DANGER_ROW ? 'bg-rose-50 dark:bg-rose-950/30' : 'bg-white dark:bg-neutral-900'}`} />
          })}
        </div>

        {/* Призрак: куда встанет выбранное слово */}
        {sel && offset !== 0 ? (() => { const p = parse(sel.blockCoords[0]); return (
          <div className="absolute rounded-md bg-amber-300/50 ring-2 ring-amber-500 pointer-events-none"
               style={{ left: left(p.x + offset), top: top(p.y), width: width(sel.blockCoords.length), height: 'var(--tile-size)' }} aria-hidden />
        ) })() : null}

        {/* Слова */}
        {figures.map(f => {
          const p = parse(f.blockCoords[0])
          const len = f.blockCoords.length
          const st = lenStyle(f.word.length)
          const isSel = f.id === selected
          return (
            <div key={f.id} data-fig={f.id} role="button" aria-pressed={isSel} aria-label={f.word}
                 className={`absolute flex rounded-md border cursor-grab ${st.bg} ${st.border} ${st.text}
                   transition-[left,top,opacity] duration-300 ease-out motion-reduce:transition-none
                   ${freshIds.has(f.id) ? 'animate-[risein_350ms_ease-out]' : ''}
                   ${isSel ? 'z-[2] ring-2 ring-amber-500 shadow-md' : ''} ${isSel && offset !== 0 ? 'opacity-40' : ''}
                   ${f.id === hintId ? 'animate-[hintpulse_900ms_ease-in-out_3]' : ''}`}
                 style={{ left: left(p.x), top: top(p.y), width: width(len), height: 'var(--tile-size)' }}>
              {f.blockCoords.map((_, i) => (
                <span key={i} className="flex-1 flex items-center justify-center font-mono font-semibold pointer-events-none"
                      style={{ fontSize: 'calc(var(--tile-size) * 0.55)' }}>{f.word[i] ?? '·'}</span>
              ))}
            </div>
          )
        })}

        {/* Сгоревшие ряды: вспышка с текстом заголовка на месте ряда */}
        {burnBands.map((b, i) => (
          <div key={`${b.id}-${i}`} aria-hidden
               className="absolute left-0 right-0 z-[3] flex items-center justify-center gap-2 px-1 bg-amber-400/95 text-[11px] font-bold uppercase tracking-wide text-neutral-900 pointer-events-none animate-[burn_1400ms_ease-out_forwards] overflow-hidden whitespace-nowrap"
               style={{ top: top(b.y), height: 'var(--tile-size)' }}>
            <span>🗞️ {b.phrase}</span><span className="text-rose-700">+{b.score}</span>
          </div>
        ))}
      </div>

      {/* Заполненность строк */}
      <div className="flex flex-col gap-[2px] py-[2px] select-none" aria-hidden>
        {Array.from({ length: ROWS }, (_, i) => ROWS - i).map(y => (
          <div key={y} className="h-[var(--tile-size)] w-6 flex items-center">
            <div className="h-1.5 w-full rounded bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
              <div className={`h-full transition-[width] duration-300 ${rowFill[y] >= COLS - 1 ? 'bg-emerald-500' : 'bg-neutral-400 dark:bg-neutral-500'}`}
                   style={{ width: `${(rowFill[y] / COLS) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
