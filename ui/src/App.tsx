// 📄 Назначение: Главный экран игры: поле, выбор и сдвиг слова (призрак-превью), ход, сгорание рядов → заголовки; Путь: /ui/src/App.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Toolbar } from './components/Toolbar'
import { MovePad } from './components/MovePad'
import { HeadlineTicker, type Headline } from './components/HeadlineTicker'
import { FinalDialog } from './components/dialogs/FinalDialog'
import { PauseDialog } from './components/dialogs/PauseDialog'
import api, { type BurnedRow, type MoveCommitResponse } from './api/api'

// === Типы и константы ===
type Fig = { id:string, word:string, headCoord:string, blockCoords:string[], isFixed:boolean }
const COLS = 11
const ROWS = 17
const DANGER_ROW = 14 // с этой высоты подсвечиваем верх стакана
const letters = ['A','B','C','D','E','F','G','H','I','J','K']
const SESSION_KEY = 'fakenews.sessionId'

const parse = (c:string) => ({ x: c.charCodeAt(0) - 64, y: parseInt(c.slice(1), 10) })
const toCoord = (x:number, y:number) => `${String.fromCharCode(64 + x)}${y}`

// Пастельные плашки по длине слова
const LEN_STYLE: Record<number, { bg:string, border:string, text:string }> = {
  1: { bg:'bg-amber-100',   border:'border-amber-300',   text:'text-amber-700' },
  2: { bg:'bg-sky-100',     border:'border-sky-300',     text:'text-sky-700' },
  3: { bg:'bg-emerald-100', border:'border-emerald-300', text:'text-emerald-700' },
  4: { bg:'bg-violet-100',  border:'border-violet-300',  text:'text-violet-700' },
  5: { bg:'bg-rose-100',    border:'border-rose-300',    text:'text-rose-700' },
}
const lenStyle = (len:number) => LEN_STYLE[Math.min(5, Math.max(1, len))]

// Сколько клеток фигура может пройти в направлении dir (локальный расчёт, сервер всё равно перепроверит)
function maxSteps(figs:Fig[], fig:Fig, dir:-1|1): number {
  const others = new Set(figs.filter(f => f.id !== fig.id).flatMap(f => f.blockCoords))
  const cells = fig.blockCoords.map(parse)
  let n = 0
  for (;;) {
    const next = cells.map(p => ({ x: p.x + dir * (n + 1), y: p.y }))
    if (next.some(p => p.x < 1 || p.x > COLS || others.has(toCoord(p.x, p.y)))) return n
    n++
  }
}

export function App(){
  const { t, i18n } = useTranslation()

  // === Состояния ===
  const [sessionId, setSessionId] = useState('')
  const [figures, setFigures] = useState<Fig[]>([])
  const [selected, setSelected] = useState('')
  const [offset, setOffset] = useState(0)          // планируемый сдвиг выбранного слова (−влево / +вправо)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(1)
  const [busy, setBusy] = useState(false)
  const [gameOver, setGameOver] = useState(false)
  const [paused, setPaused] = useState(false)
  const [headlines, setHeadlines] = useState<Headline[]>([])
  const [burnBands, setBurnBands] = useState<BurnedRow[]>([])
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set())
  const [shake, setShake] = useState(false)
  const [error, setError] = useState('')
  const [turns, setTurns] = useState(0)

  const gridRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ startX:number, pitch:number, moved:boolean } | null>(null)

  const selFig = figures.find(f => f.id === selected)
  const limits = useMemo(() => selFig
    ? { left: maxSteps(figures, selFig, -1), right: maxSteps(figures, selFig, 1) }
    : { left: 0, right: 0 }, [figures, selFig])
  const clampOffset = useCallback((v:number) => Math.max(-limits.left, Math.min(limits.right, v)), [limits])

  // Призрак: где окажется выбранное слово после сдвига
  const ghost = useMemo(() => {
    if (!selFig || offset === 0) return new Set<string>()
    return new Set(selFig.blockCoords.map(c => { const p = parse(c); return toCoord(p.x + offset, p.y) }))
  }, [selFig, offset])

  // === Загрузка/сессия ===
  const applyState = useCallback((st:any) => {
    setFigures(st.figures || [])
    setScore(st.score ?? 0)
    setHeadlines((st.broadcast || []).map((b:any) => ({ phrase: b.phrase, reaction: b.reaction })))
    setGameOver(!!st.endedAt)
  }, [])

  const newGame = useCallback(async () => {
    setBusy(true); setError('')
    try {
      const s = await api.createSession(i18n.language)
      localStorage.setItem(SESSION_KEY, s.sessionId)
      setSessionId(s.sessionId)
      applyState(await api.getSession(s.sessionId))
      setSelected(''); setOffset(0); setCombo(1); setTurns(0); setBurnBands([])
    } catch (e:any) { setError(t('network_error')) }
    finally { setBusy(false) }
  }, [applyState, i18n.language, t])

  useEffect(() => { (async () => {
    // Продолжаем незавершённую партию после перезагрузки страницы
    const saved = localStorage.getItem(SESSION_KEY)
    if (saved) {
      try {
        const st:any = await api.getSession(saved)
        if (!st.endedAt) { setSessionId(saved); applyState(st); setTurns(1); return }
      } catch { /* сессия не найдена — начнём новую */ }
    }
    await newGame()
  })() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Сбрасываем план при смене выбранного слова
  useEffect(() => { setOffset(0) }, [selected])

  // === Ход ===
  const commit = useCallback(async (steps:number) => {
    if (!sessionId || !selFig || steps === 0 || busy || gameOver || paused) return
    const beforeIds = new Set(figures.map(f => f.id))
    setBusy(true); setError('')
    try {
      const r = await api.move(sessionId, {
        figureId: selFig.id, direction: steps < 0 ? 'left' : 'right', steps: Math.abs(steps), preview: false
      }) as MoveCommitResponse
      setOffset(0)
      if (!r.success) { setShake(true); window.setTimeout(() => setShake(false), 300); return }
      const st:any = await api.getSession(sessionId)
      applyState(st)
      setTurns(n => n + 1)
      setCombo(r.cascades > 1 ? r.cascades : 1)
      if (r.burned?.length) {
        setBurnBands(r.burned)
        window.setTimeout(() => setBurnBands([]), 1400)
      }
      const fresh = new Set<string>((st.figures || []).map((f:Fig) => f.id).filter((id:string) => !beforeIds.has(id)))
      setFreshIds(fresh)
      window.setTimeout(() => setFreshIds(new Set()), 900)
      if (!(st.figures || []).some((f:Fig) => f.id === selFig.id)) setSelected('')
    } catch (e:any) {
      setError(t('network_error'))
    } finally { setBusy(false) }
  }, [sessionId, selFig, busy, gameOver, paused, figures, applyState, t])

  const selectNext = useCallback((dir:1|-1 = 1) => {
    if (!figures.length) return
    // порядок: сверху вниз, слева направо — как читается поле
    const order = [...figures].sort((a, b) => {
      const pa = parse(a.blockCoords[0]), pb = parse(b.blockCoords[0])
      return pb.y - pa.y || pa.x - pb.x
    })
    const i = order.findIndex(f => f.id === selected)
    setSelected(order[(i + dir + order.length) % order.length].id)
  }, [figures, selected])

  // === Клавиатура: ←/→ планируем сдвиг, Enter/Space/↓ — ход, ↑/Tab — следующее слово, Esc — пауза ===
  useEffect(() => {
    const onKey = (e:KeyboardEvent) => {
      if (gameOver) return
      if (e.key === 'Escape' || e.key === 'p') { setPaused(p => !p); return }
      if (paused) return
      if (e.key === 'ArrowLeft')  { e.preventDefault(); if (!selFig) selectNext(); else setOffset(o => clampOffset(o - 1)) }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (!selFig) selectNext(); else setOffset(o => clampOffset(o + 1)) }
      else if (e.key === 'ArrowUp' || e.key === 'Tab') { e.preventDefault(); selectNext(e.shiftKey ? -1 : 1) }
      else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); void commit(offset) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [gameOver, paused, selFig, selectNext, clampOffset, commit, offset])

  // === Перетаскивание: тянем слово, отпускаем — ход ===
  function cellPitch(): number {
    const cell = gridRef.current?.querySelector('[data-coord]') as HTMLElement | null
    return cell ? cell.getBoundingClientRect().width + 2 : 28 // + gap-[2px]
  }
  function coordFromEvent(e:React.PointerEvent): string | null {
    const el = (e.target as HTMLElement).closest?.('[data-coord]') as HTMLElement | null
    return el?.dataset.coord ?? null
  }
  const onPointerDown = (e:React.PointerEvent<HTMLDivElement>) => {
    if (busy || gameOver || paused) return
    const coord = coordFromEvent(e)
    const fig = coord ? figures.find(f => f.blockCoords.includes(coord)) : undefined
    if (!fig) return
    if (fig.id !== selected) setSelected(fig.id)
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { startX: e.clientX, pitch: cellPitch(), moved: false }
  }
  const onPointerMove = (e:React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || !selFig) return
    const raw = Math.round((e.clientX - d.startX) / d.pitch)
    if (raw !== 0) d.moved = true
    setOffset(clampOffset(raw))
  }
  const onPointerUp = () => {
    const d = drag.current
    drag.current = null
    if (d?.moved) void commit(offset)
  }

  // === Рендер ===
  const gridRows = Array.from({ length: ROWS }, (_, i) => ROWS - i)
  const cellOwner = useMemo(() => {
    const m = new Map<string, Fig>()
    for (const f of figures) for (const c of f.blockCoords) m.set(c, f)
    return m
  }, [figures])
  const rowFill = useMemo(() => {
    const res: Record<number, number> = {}
    for (let y = 1; y <= ROWS; y++) res[y] = 0
    for (const c of cellOwner.keys()) res[parse(c).y]++
    return res
  }, [cellOwner])
  const maxY = useMemo(() => Math.max(0, ...[...cellOwner.keys()].map(c => parse(c).y)), [cellOwner])
  const danger = maxY >= DANGER_ROW

  return (
    <div className="min-h-dvh flex flex-col bg-neutral-50 text-neutral-900">
      <Toolbar score={score} combo={combo} onPause={() => setPaused(true)} danger={danger} />

      <HeadlineTicker items={headlines} />

      <div className="flex-1 px-2 py-3 flex flex-col items-center gap-2">
        {turns === 0 && !gameOver ? (
          <p className="text-xs text-neutral-500 text-center max-w-xs">{t('hint')}</p>
        ) : null}
        {error ? <p role="alert" className="text-xs text-rose-600">{error}</p> : null}

        <div className={`flex items-start gap-1 ${shake ? 'animate-[shake_300ms]' : ''}`}>
          {/* Игровая сетка */}
          <div ref={gridRef}
               className={`relative overflow-hidden grid grid-cols-11 gap-[2px] p-[2px] rounded-md touch-none select-none ${danger ? 'bg-rose-200' : 'bg-neutral-200'} ${busy ? 'cursor-wait' : ''}`}
               onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
            {gridRows.map(y => (
              <React.Fragment key={y}>
                {letters.map((L, col) => {
                  const coord = `${L}${y}`
                  const fig = cellOwner.get(coord)
                  const isSel = !!fig && fig.id === selected
                  const len = fig?.word?.length || 1
                  const st = fig ? lenStyle(len) : null
                  const prevSame = !!fig && col > 0 && cellOwner.get(`${letters[col-1]}${y}`) === fig
                  const nextSame = !!fig && col < COLS - 1 && cellOwner.get(`${letters[col+1]}${y}`) === fig
                  const radius = !prevSame && !nextSame ? 'rounded-md' : !prevSame ? 'rounded-l-md' : !nextSame ? 'rounded-r-md' : ''
                  const isGhost = ghost.has(coord)
                  const dangerRow = y >= DANGER_ROW
                  return (
                    <div key={coord} data-coord={coord}
                         className={`tile relative ${fig ? 'cursor-grab' : ''} ${!fig ? (dangerRow ? 'bg-rose-50' : 'bg-white') : ''}`}>
                      {fig ? (
                        <span
                          className={`absolute inset-y-0 border ${st!.bg} ${st!.border} ${radius} ${prevSame ? 'border-l-0' : ''} ${nextSame ? 'border-r-0' : ''} ${isSel && offset !== 0 ? 'opacity-40' : ''}`}
                          style={{ left: prevSame ? -2 : 0, right: nextSame ? -2 : 0 }} />
                      ) : null}
                      {isGhost ? <span className="absolute inset-0 rounded-sm bg-amber-300/50 ring-1 ring-amber-500" /> : null}
                      {fig ? (
                        <span className={`relative z-[1] w-full h-full flex items-center justify-center font-mono font-semibold ${st!.text}`} style={{ fontSize: 'calc(var(--tile-size) * 0.55)' }}>
                          {fig.word?.[fig.blockCoords.indexOf(coord)] ?? '·'}
                        </span>
                      ) : null}
                      {isSel ? <span className="absolute inset-0 z-[2] ring-2 ring-amber-500 pointer-events-none" /> : null}
                      {fig && freshIds.has(fig.id) ? <span className="absolute inset-0 z-[2] bg-emerald-300/50 pointer-events-none animate-[fadeout_900ms_ease-out_forwards]" /> : null}
                    </div>
                  )
                })}
              </React.Fragment>
            ))}

            {/* Сгоревшие ряды: вспышка с текстом заголовка на месте ряда */}
            {burnBands.map((b, i) => (
              <div key={`${b.y}-${b.cascade}-${i}`}
                   className="absolute left-0 right-0 z-[3] flex items-center justify-center px-1 bg-amber-400/90 text-[11px] font-bold uppercase tracking-wide text-neutral-900 pointer-events-none animate-[burn_1400ms_ease-out_forwards] overflow-hidden whitespace-nowrap"
                   style={{ top: `calc(${ROWS - b.y} * (var(--tile-size) + 2px) + 2px)`, height: 'var(--tile-size)' }}>
                🗞️ {b.phrase}
              </div>
            ))}
          </div>

          {/* Заполненность строк */}
          <div className="flex flex-col gap-[2px] py-[2px] select-none" aria-hidden>
            {gridRows.map(y => (
              <div key={`m-${y}`} className="h-[var(--tile-size)] w-7 flex items-center">
                <div className="h-1.5 w-full rounded bg-neutral-200 overflow-hidden">
                  <div className={`h-full ${rowFill[y] >= COLS - 1 ? 'bg-emerald-500' : 'bg-neutral-400'}`} style={{ width: `${(rowFill[y] / COLS) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <MovePad
        disabled={busy || gameOver || paused || !selFig}
        canLeft={limits.left + offset > 0}
        canRight={limits.right - offset > 0}
        offset={offset}
        onLeft={() => setOffset(o => clampOffset(o - 1))}
        onRight={() => setOffset(o => clampOffset(o + 1))}
        onCommit={() => void commit(offset)}
        onNext={() => selectNext()}
        hasFigures={figures.length > 0}
      />

      <PauseDialog open={paused && !gameOver} onClose={() => setPaused(false)} />
      <FinalDialog open={gameOver} score={score} headlines={headlines.slice(0, 3)}
                   onAgain={() => void newGame()} onExit={() => { localStorage.removeItem(SESSION_KEY); setGameOver(false); setFigures([]); }} />
    </div>
  )
}

export default App
