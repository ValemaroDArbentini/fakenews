// 📄 Назначение: Главный экран игры: состояние партии, ввод (перетаскивание/кнопки/клавиатура), ход, подсказки,
//    эффекты сгорания, диалоги, эфир; Путь: /ui/src/App.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Toolbar } from './components/Toolbar'
import { MovePad } from './components/MovePad'
import { Board, COLS, DANGER_ROW, parse } from './components/Board'
import { NextLayer } from './components/NextLayer'
import { HeadlineTicker, type Headline } from './components/HeadlineTicker'
import { BroadcastDrawer } from './components/BroadcastDrawer'
import { FinalDialog } from './components/dialogs/FinalDialog'
import { PauseDialog } from './components/dialogs/PauseDialog'
import { WinDialog } from './components/dialogs/WinDialog'
import api, { type BurnedRow, type Figure, type Milestone, type SessionState } from './api/api'
import { bindBackButton, haptic, loadTelegram, shareText } from './lib/telegram'
import { loadSaved, storeSaved, useTheme, type SavedHeadline } from './lib/settings'

const SESSION_KEY = 'fakenews.sessionId'

// Сколько клеток слово может пройти в направлении dir (локальный расчёт для призрака; сервер перепроверяет)
function maxSteps(figs: Figure[], fig: Figure, dir: -1 | 1): number {
  const others = new Set(figs.filter(f => f.id !== fig.id).flatMap(f => f.blockCoords))
  const cells = fig.blockCoords.map(parse)
  let n = 0
  for (;;) {
    const next = cells.map(p => ({ x: p.x + dir * (n + 1), y: p.y }))
    if (next.some(p => p.x < 1 || p.x > COLS || others.has(`${String.fromCharCode(64 + p.x)}${p.y}`))) return n
    n++
  }
}

export function App() {
  const { t, i18n } = useTranslation()
  const [theme, setTheme] = useTheme()

  // === Состояние партии (зеркало сервера) ===
  const [sessionId, setSessionId] = useState('')
  const [st, setSt] = useState<SessionState | null>(null)
  const figures = st?.figures ?? []
  const headlines: Headline[] = useMemo(() => (st?.broadcast ?? []).map(b => ({
    id: b.id, phrase: b.phrase, reaction: b.reaction, score: b.score, bonuses: b.bonuses, saved: b.isSavedByUser
  })), [st])
  const gameOver = !!st?.endedAt

  // === Локальное состояние интерфейса ===
  const [selected, setSelectedRaw] = useState('')
  const [offset, setOffset] = useState(0)          // планируемый сдвиг выбранного слова (−влево / +вправо)
  const [busy, setBusy] = useState(false)
  const [hintBusy, setHintBusy] = useState(false)
  const [hintId, setHintId] = useState('')
  const [cascade, setCascade] = useState(1)
  const [paused, setPaused] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [finalDismissed, setFinalDismissed] = useState(false)
  const [milestone, setMilestone] = useState<Milestone | null>(null)
  const [burnBands, setBurnBands] = useState<BurnedRow[]>([])
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set())
  const [shake, setShake] = useState(false)
  const [toast, setToast] = useState('')
  const [announce, setAnnounce] = useState('')
  const [saved, setSaved] = useState<SavedHeadline[]>(() => loadSaved())

  const gridRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ startX: number, pitch: number, moved: boolean } | null>(null)
  const toastTimer = useRef(0)

  const select = useCallback((id: string) => { setSelectedRaw(id); setOffset(0); setHintId('') }, [])
  const showToast = useCallback((text: string, ms = 1800) => {
    setToast(text); window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), ms)
  }, [])

  const selFig = figures.find(f => f.id === selected)
  const limits = useMemo(() => selFig
    ? { left: maxSteps(figures, selFig, -1), right: maxSteps(figures, selFig, 1) }
    : { left: 0, right: 0 }, [figures, selFig])
  const clampOffset = useCallback((v: number) => Math.max(-limits.left, Math.min(limits.right, v)), [limits])

  const maxY = useMemo(() => Math.max(0, ...figures.flatMap(f => f.blockCoords.map(c => parse(c).y))), [figures])
  const danger = maxY >= DANGER_ROW
  const modalOpen = paused || drawer || !!milestone || (gameOver && !finalDismissed)

  // === Загрузка/сессия ===
  const refresh = useCallback(async (id: string) => {
    const s = await api.getSession(id)
    setSt(s)
    return s
  }, [])

  const newGame = useCallback(async () => {
    setBusy(true)
    try {
      const s = await api.createSession(i18n.language)
      localStorage.setItem(SESSION_KEY, s.sessionId)
      setSessionId(s.sessionId)
      await refresh(s.sessionId)
      select(''); setCascade(1); setBurnBands([]); setFinalDismissed(false); setMilestone(null)
    } catch { showToast(t('network_error'), 4000) }
    finally { setBusy(false) }
  }, [i18n.language, refresh, select, showToast, t])

  useEffect(() => { (async () => {
    await loadTelegram()
    // Продолжаем незавершённую партию после перезагрузки страницы
    const savedId = localStorage.getItem(SESSION_KEY)
    if (savedId) {
      try {
        const s = await api.getSession(savedId)
        if (!s.endedAt) { setSessionId(savedId); setSt(s); return }
      } catch { /* сессия не найдена — начнём новую */ }
    }
    await newGame()
  })() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Кнопка «Назад» в Telegram закрывает открытый диалог
  useEffect(() => bindBackButton(modalOpen, () => {
    if (drawer) setDrawer(false); else if (milestone) setMilestone(null); else if (paused) setPaused(false)
  }), [modalOpen, drawer, milestone, paused])

  // === Ход ===
  const commit = useCallback(async (steps: number) => {
    if (!sessionId || !selFig || steps === 0 || busy || gameOver || modalOpen) return
    const beforeIds = new Set(figures.map(f => f.id))
    setBusy(true); haptic('move')
    try {
      const r = await api.move(sessionId, {
        figureId: selFig.id, direction: steps < 0 ? 'left' : 'right', steps: Math.abs(steps), preview: false
      })
      setOffset(0); setHintId('')
      if (!r.success) {
        setShake(true); window.setTimeout(() => setShake(false), 300)
        haptic('blocked'); showToast(t('blocked'))
        return
      }
      const s = await refresh(sessionId)
      setCascade(r.cascades > 1 ? r.cascades : 1)
      if (r.burned.length) {
        setBurnBands(r.burned)
        window.setTimeout(() => setBurnBands([]), 1400)
        haptic('burn')
        const total = r.burned.reduce((a, b) => a + b.score, 0)
        const bonuses = [...new Set(r.burned.flatMap(b => b.bonuses))].map(b => t(`bonus_${b}`))
        showToast(`+${total}${bonuses.length ? ` · ${bonuses.join(' · ')}` : ''}`, 2200)
        setAnnounce(r.burned.map(b => t('announce_burn', { phrase: b.phrase, score: b.score })).join(' '))
      } else if (r.layerRaised) {
        setAnnounce(t('announce_layer'))
      }
      const fresh = new Set(s.figures.map(f => f.id).filter(id => !beforeIds.has(id)))
      setFreshIds(fresh)
      window.setTimeout(() => setFreshIds(new Set()), 600)
      if (!s.figures.some(f => f.id === selFig.id)) select('')
      if (r.milestone) window.setTimeout(() => setMilestone(r.milestone), r.burned.length ? 1000 : 0)
      if (r.gameOver) haptic('over')
    } catch {
      showToast(t('network_error'), 4000)
    } finally { setBusy(false) }
  }, [sessionId, selFig, busy, gameOver, modalOpen, figures, refresh, select, showToast, t])

  const requestHint = useCallback(async () => {
    if (!sessionId || hintBusy || busy || gameOver || modalOpen) return
    if ((st?.hintsLeft ?? 0) <= 0) { showToast(t('hint_none')); return }
    setHintBusy(true)
    try {
      const h = await api.hint(sessionId)
      setSt(s => s ? { ...s, hintsLeft: h.hintsLeft } : s)
      if (!h.found || !h.figureId) { showToast(t('hint_nothing')); return }
      setSelectedRaw(h.figureId)
      setOffset((h.direction === 'left' ? -1 : 1) * (h.steps ?? 1))
      setHintId(h.figureId)
      showToast(t('hint_ready'), 2600)
    } catch { showToast(t('network_error'), 4000) }
    finally { setHintBusy(false) }
  }, [sessionId, hintBusy, busy, gameOver, modalOpen, st?.hintsLeft, showToast, t])

  const giveUp = useCallback(async () => {
    setPaused(false)
    if (!sessionId) return
    try { await api.end(sessionId); await refresh(sessionId); haptic('over') } catch { showToast(t('network_error'), 4000) }
  }, [sessionId, refresh, showToast, t])

  const selectNext = useCallback((dir: 1 | -1 = 1) => {
    if (!figures.length) return
    // порядок: сверху вниз, слева направо — как читается поле
    const order = [...figures].sort((a, b) => {
      const pa = parse(a.blockCoords[0]), pb = parse(b.blockCoords[0])
      return pb.y - pa.y || pa.x - pb.x
    })
    const i = order.findIndex(f => f.id === selected)
    select(order[(i + dir + order.length) % order.length].id)
  }, [figures, selected, select])

  // === Избранное и «поделиться» ===
  const toggleSave = useCallback((h: Headline) => {
    const isSaved = saved.some(s => s.id === h.id)
    const next = isSaved ? saved.filter(s => s.id !== h.id) : [{ id: h.id, phrase: h.phrase, reaction: h.reaction, savedAt: new Date().toISOString() }, ...saved]
    setSaved(next); storeSaved(next)
    if (sessionId && headlines.some(x => x.id === h.id)) void api.saveHeadline(sessionId, h.id, !isSaved).catch(() => {})
  }, [saved, sessionId, headlines])

  const share = useCallback(async (h: { phrase: string, reaction: string }) => {
    const res = await shareText(t('share_text', { phrase: h.phrase, reaction: h.reaction }))
    if (res === 'copied') showToast(t('copied'))
  }, [showToast, t])

  // === Клавиатура ===
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (drawer) setDrawer(false); else if (milestone) setMilestone(null); else if (!gameOver) setPaused(p => !p)
        return
      }
      if (modalOpen || gameOver) return
      const k = e.key.toLowerCase()
      if (k === 'arrowleft')  { e.preventDefault(); if (!selFig) selectNext(); else setOffset(o => clampOffset(o - 1)) }
      else if (k === 'arrowright') { e.preventDefault(); if (!selFig) selectNext(); else setOffset(o => clampOffset(o + 1)) }
      else if (k === 'arrowup' || k === 'tab') { e.preventDefault(); selectNext(e.shiftKey ? -1 : 1) }
      else if (k === 'enter' || k === ' ' || k === 'arrowdown') { e.preventDefault(); void commit(offset) }
      else if (k === 'h' || k === 'р') { void requestHint() }
      else if (k === 'b' || k === 'и') { setDrawer(true) }
      else if (k === 'p' || k === 'з') { setPaused(true) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modalOpen, gameOver, drawer, milestone, selFig, selectNext, clampOffset, commit, offset, requestHint])

  // === Перетаскивание: тянем слово, отпускаем — ход ===
  const cellPitch = () => {
    const cell = gridRef.current?.querySelector('[data-cell]') as HTMLElement | null
    return cell ? cell.getBoundingClientRect().width + 2 : 28 // + gap 2px
  }
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (busy || gameOver || modalOpen) return
    const id = (e.target as HTMLElement).closest?.('[data-fig]')?.getAttribute('data-fig')
    if (!id) return
    if (id !== selected) select(id)
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { startX: e.clientX, pitch: cellPitch(), moved: false }
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || !selFig) return
    const raw = Math.round((e.clientX - d.startX) / d.pitch)
    if (raw !== 0) d.moved = true
    if (d.moved) setOffset(clampOffset(raw))
  }
  const onPointerUp = () => {
    const d = drag.current
    drag.current = null
    if (d?.moved) void commit(offset)
  }

  // === Рендер ===
  const best = useMemo(() => [...headlines].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0], [headlines])

  return (
    <div className="min-h-dvh flex flex-col bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <Toolbar score={st?.score ?? 0} level={st?.level ?? 1} streakMultiplier={st?.streakMultiplier ?? 1} cascade={cascade}
               danger={danger} onPause={() => setPaused(true)} onBroadcast={() => setDrawer(true)} newsCount={headlines.length} />

      <HeadlineTicker items={headlines} onOpen={() => setDrawer(true)} />

      <main className="flex-1 px-2 py-3 flex flex-col items-center gap-2">
        {(st?.turnNumber ?? 0) === 0 && !gameOver ? (
          <p className="text-xs text-neutral-500 text-center max-w-xs">{t('onboarding')}</p>
        ) : null}

        <div className={shake ? 'animate-[shake_300ms]' : ''}>
          <Board figures={figures} selected={selected} offset={offset} freshIds={freshIds} burnBands={burnBands} hintId={hintId}
                 danger={danger} busy={busy} gridRef={gridRef}
                 onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} />
        </div>

        {st && !gameOver ? <NextLayer layer={st.nextLayer} turnsLeft={st.turnsUntilLayer} interval={st.layerInterval} /> : null}

        <div className="sr-only" aria-live="assertive">{announce}</div>
      </main>

      {toast ? (
        <div role="status" className="fixed left-1/2 -translate-x-1/2 top-28 z-40 px-3 py-2 rounded-xl bg-neutral-900/90 text-white text-sm shadow-lg max-w-[90vw] text-center animate-[slidein_200ms_ease-out]">
          {toast}
        </div>
      ) : null}

      {gameOver && finalDismissed ? (
        <div className="p-3 border-t flex justify-center dark:border-neutral-800">
          <button onClick={() => void newGame()} className="h-12 px-6 rounded-2xl border bg-amber-400 border-amber-500 text-neutral-900 font-semibold">{t('play_again')}</button>
        </div>
      ) : (
        <MovePad
          disabled={busy || gameOver || modalOpen || !selFig}
          canLeft={limits.left + offset > 0}
          canRight={limits.right - offset > 0}
          offset={offset}
          hintsLeft={st?.hintsLeft ?? 0}
          hintBusy={hintBusy || busy || gameOver}
          onLeft={() => setOffset(o => clampOffset(o - 1))}
          onRight={() => setOffset(o => clampOffset(o + 1))}
          onCommit={() => void commit(offset)}
          onNext={() => selectNext()}
          onHint={() => void requestHint()}
          hasFigures={figures.length > 0}
        />
      )}

      <PauseDialog open={paused && !gameOver} onClose={() => setPaused(false)} theme={theme} onTheme={setTheme} onGiveUp={() => void giveUp()} />
      <WinDialog milestone={gameOver ? null : milestone} headlines={st?.headlines ?? 0} best={best}
                 onContinue={() => setMilestone(null)} onShare={h => void share(h)} />
      <BroadcastDrawer open={drawer} onClose={() => setDrawer(false)} items={headlines} saved={saved}
                       onToggleSave={toggleSave} onShare={h => void share(h)} />
      <FinalDialog open={gameOver && !finalDismissed} score={st?.score ?? 0} level={st?.level ?? 1} headlines={headlines}
                   onAgain={() => void newGame()} onShare={h => void share(h)}
                   onExit={() => { localStorage.removeItem(SESSION_KEY); setFinalDismissed(true) }} />
    </div>
  )
}

export default App
