// 📄 Назначение: Главный экран игры: состояние партии, ввод (перетаскивание/кнопки/клавиатура), ход, подсказки,
//    эффекты сгорания, диалоги, эфир; Путь: /ui/src/App.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Toolbar } from './components/Toolbar'
import { MovePad } from './components/MovePad'
import { Board, CASCADE_DELAY, COLS, DANGER_ROW, parse } from './components/Board'
import { Confetti, ShoutLayer, Siren, type Shout } from './components/Fx'
import { NextLayer } from './components/NextLayer'
import { HeadlineTicker, type Headline } from './components/HeadlineTicker'
import { BroadcastDrawer } from './components/BroadcastDrawer'
import { FinalDialog } from './components/dialogs/FinalDialog'
import { PauseDialog } from './components/dialogs/PauseDialog'
import { WinDialog } from './components/dialogs/WinDialog'
import api, { type BurnedRow, type Figure, type Milestone, type SessionState } from './api/api'
import { bindBackButton, haptic, loadTelegram, shareText } from './lib/telegram'
import { loadSaved, storeSaved, useTheme, type SavedHeadline } from './lib/settings'
import { sfx, useSound } from './lib/sfx'

const SESSION_KEY = 'fakenews.sessionId'
const wait = (ms: number) => new Promise(r => window.setTimeout(r, ms))
const shiftCoord = (c: string, dx: number) => { const p = parse(c); return `${String.fromCharCode(64 + p.x + dx)}${p.y}` }
const yOf = (f: Figure) => parse(f.blockCoords[0]).y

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
  const [sound, setSound] = useSound()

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
  const [landIds, setLandIds] = useState<Set<string>>(new Set())
  const [quake, setQuake] = useState(0)            // сила тряски экрана при сгорании (0 — нет)
  const [shout, setShout] = useState<Shout | null>(null)
  const [confetti, setConfetti] = useState(0)
  const [shake, setShake] = useState(false)
  const [toast, setToast] = useState('')
  const [announce, setAnnounce] = useState('')
  const [saved, setSaved] = useState<SavedHeadline[]>(() => loadSaved())

  const gridRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ startX: number, pitch: number, moved: boolean } | null>(null)
  const toastTimer = useRef(0)
  const shoutTimer = useRef(0)

  const select = useCallback((id: string) => { setSelectedRaw(id); setOffset(0); setHintId(''); if (id) sfx('select') }, [])
  const showShout = useCallback((sh: Omit<Shout, 'id'>, ms = 1300) => {
    setShout({ ...sh, id: Date.now() }); window.clearTimeout(shoutTimer.current)
    shoutTimer.current = window.setTimeout(() => setShout(null), ms)
  }, [])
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
      showShout({ text: t('on_air_stamp'), kind: 'stamp' }, 1300); sfx('start')
    } catch { showToast(t('network_error'), 4000) }
    finally { setBusy(false) }
  }, [i18n.language, refresh, select, showToast, showShout, t])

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
    const before = figures
    const beforeIds = new Set(before.map(f => f.id))
    setBusy(true); haptic('move'); setToast('')
    try {
      const r = await api.move(sessionId, {
        figureId: selFig.id, direction: steps < 0 ? 'left' : 'right', steps: Math.abs(steps), preview: false
      })
      setOffset(0); setHintId('')
      if (!r.success) {
        setShake(true); window.setTimeout(() => setShake(false), 300)
        haptic('blocked'); sfx('blocked'); showToast(t('blocked'))
        return
      }
      sfx('move')
      const s = await api.getSession(sessionId)
      // Промежуточный кадр: слово уже сдвинуто, сгорающий ряд ещё на месте — затем вспышка и состояние сервера
      const dx = (steps < 0 ? -1 : 1) * r.performedSteps
      const shifted = before.map(f => f.id === selFig.id ? { ...f, blockCoords: f.blockCoords.map(c => shiftCoord(c, dx)) } : f)
      setCascade(r.cascades > 1 ? r.cascades : 1)
      if (r.burned.length) {
        setSt(prev => prev ? { ...prev, figures: shifted } : prev)
        await wait(170)
        const rows = r.burned.length
        const waves = Math.max(1, ...r.burned.map(b => b.cascade))
        setBurnBands(r.burned)
        window.setTimeout(() => setBurnBands([]), 1800 + (waves - 1) * CASCADE_DELAY)
        haptic('burn'); sfx('burn', rows + waves - 1)
        for (let w = 2; w <= waves; w++) window.setTimeout(() => { sfx('burn', rows + w); haptic('burn') }, (w - 1) * CASCADE_DELAY)
        setQuake(Math.min(12, 3 + rows * 2 + (waves - 1) * 3)); window.setTimeout(() => setQuake(0), 500)
        const total = r.burned.reduce((a, b) => a + b.score, 0)
        const text = waves > 1 ? t('shout_cascade', { n: waves })
          : rows >= 3 ? t('shout_triple')
          : rows === 2 ? t('shout_double')
          : s.streakMultiplier >= 2 ? t('shout_streak', { m: s.streakMultiplier })
          : t(`shout_single_${1 + Math.floor(Math.random() * 3)}`)
        const bonuses = [...new Set(r.burned.flatMap(b => b.bonuses))].map(b => t(`bonus_${b}`))
        showShout({ text, sub: `+${total}${bonuses.length ? ` · ${bonuses.join(' · ')}` : ''}` }, 1400)
        setAnnounce(r.burned.map(b => t('announce_burn', { phrase: b.phrase, score: b.score })).join(' '))
        await wait(220)
      } else if (r.layerRaised) {
        sfx('layer')
        setAnnounce(t('announce_layer'))
      }
      setSt(s)
      const was = new Map((r.burned.length ? shifted : before).map(f => [f.id, yOf(f)]))
      const landed = new Set(s.figures.filter(f => was.has(f.id) && yOf(f) < was.get(f.id)!).map(f => f.id))
      setLandIds(landed)
      window.setTimeout(() => setLandIds(new Set()), 700)
      const fresh = new Set(s.figures.map(f => f.id).filter(id => !beforeIds.has(id)))
      setFreshIds(fresh)
      window.setTimeout(() => setFreshIds(new Set()), 600)
      if (!s.figures.some(f => f.id === selFig.id)) select('')
      if (r.milestone) window.setTimeout(() => { setMilestone(r.milestone); setConfetti(Date.now()); sfx('level') }, r.burned.length ? 1100 : 0)
      if (r.gameOver) { haptic('over'); sfx('over') }
    } catch {
      showToast(t('network_error'), 4000)
    } finally { setBusy(false) }
  }, [sessionId, selFig, busy, gameOver, modalOpen, figures, select, showToast, showShout, t])

  // Тик при каждом шаге планирования
  useEffect(() => { if (offset) sfx('step') }, [offset])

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
    <div className="studio-bg min-h-dvh flex flex-col text-[color:var(--ink)]">
      <Siren on={danger && !gameOver} />
      <Toolbar score={st?.score ?? 0} level={st?.level ?? 1} streakMultiplier={st?.streakMultiplier ?? 1} cascade={cascade}
               danger={danger} onPause={() => setPaused(true)} onBroadcast={() => setDrawer(true)} newsCount={headlines.length} />

      <HeadlineTicker items={headlines} onOpen={() => setDrawer(true)} />

      <main className={`relative z-[1] flex-1 px-2 py-3 flex flex-col items-center gap-3 ${quake ? 'animate-[quake_450ms_ease-out]' : ''}`}
            style={{ ['--q' as any]: quake }}>
        {(st?.turnNumber ?? 0) === 0 && !gameOver ? (
          <p className="text-[11px] leading-snug text-[color:var(--ink-dim)] text-center max-w-xs">{t('onboarding')}</p>
        ) : null}

        <div className={shake ? 'animate-[shake_300ms]' : ''}>
          <Board figures={figures} selected={selected} offset={offset} freshIds={freshIds} landIds={landIds} burnBands={burnBands} hintId={hintId}
                 danger={danger} busy={busy} gridRef={gridRef}
                 onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} />
        </div>

        {st && !gameOver ? <NextLayer layer={st.nextLayer} turnsLeft={st.turnsUntilLayer} interval={st.layerInterval} /> : null}

        <div className="sr-only" aria-live="assertive">{announce}</div>
      </main>

      {toast ? (
        <div role="status" className="fixed left-1/2 -translate-x-1/2 top-32 z-40 px-3 py-2 rounded-xl bg-black/85 text-white text-xs font-bold uppercase tracking-wide ring-1 ring-[color:var(--gold)]/50 shadow-[0_0_20px_rgba(255,197,49,.35)] max-w-[90vw] text-center animate-[slidein_200ms_ease-out]">
          {toast}
        </div>
      ) : null}

      {gameOver && finalDismissed ? (
        <div className="panel relative z-10 p-3 flex justify-center border-x-0 border-b-0">
          <button onClick={() => void newGame()} className="key key-red h-14 px-8 rounded-2xl font-display font-black uppercase">{t('play_again')}</button>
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

      <PauseDialog open={paused && !gameOver} onClose={() => setPaused(false)} theme={theme} onTheme={setTheme} sound={sound} onSound={setSound} onGiveUp={() => void giveUp()} />
      <WinDialog milestone={gameOver ? null : milestone} headlines={st?.headlines ?? 0} best={best}
                 onContinue={() => setMilestone(null)} onShare={h => void share(h)} />
      <BroadcastDrawer open={drawer} onClose={() => setDrawer(false)} items={headlines} saved={saved}
                       onToggleSave={toggleSave} onShare={h => void share(h)} />
      <FinalDialog open={gameOver && !finalDismissed} score={st?.score ?? 0} level={st?.level ?? 1} headlines={headlines} turns={st?.turnNumber ?? 0}
                   onAgain={() => void newGame()} onShare={h => void share(h)}
                   onExit={() => { localStorage.removeItem(SESSION_KEY); setFinalDismissed(true) }} />

      <ShoutLayer shout={shout} />
      <Confetti burst={confetti} />
    </div>
  )
}

export default App
