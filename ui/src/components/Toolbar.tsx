// 📄 Назначение: Верхняя панель: логотип, счёт (накручивается), уровень, серия/каскад, эфир, пауза; Путь: /ui/src/components/Toolbar.tsx
import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

type Props = { score:number, level:number, streakMultiplier:number, cascade:number, danger:boolean, onPause:()=>void, onBroadcast:()=>void, newsCount:number }

// Плавно «накручивает» число к новому значению
export function useCountUp(value: number, ms = 650): number {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = performance.now(), a = from.current, b = value
    if (a === b) return
    let raf = 0
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / ms), e = 1 - Math.pow(1 - k, 3)
      const v = Math.round(a + (b - a) * e)
      setShown(v); from.current = v
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, ms])
  return shown
}

export function Toolbar({ score, level, streakMultiplier, cascade, danger, onPause, onBroadcast, newsCount }: Props) {
  const { t } = useTranslation()
  const shown = useCountUp(score)
  const rolling = shown !== score
  const btn = 'key h-10 min-w-10 px-2 rounded-xl text-base'
  return (
    <header className={`panel relative z-10 flex items-center justify-between gap-2 px-3 py-2 sticky top-0 border-x-0 border-t-0 ${danger ? '!bg-rose-950/60' : ''}`}>
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="font-display font-black leading-none text-[13px] tracking-tight select-none" aria-hidden>
          <span className="bg-[color:var(--accent)] text-white px-1 rounded-sm">FAKE</span><br /><span>NEWS</span>
        </div>
        <div className="flex flex-col leading-none">
          <span className="text-[9px] uppercase tracking-widest text-[color:var(--ink-dim)]">{t('score')}</span>
          <b className={`font-display font-black tabular-nums text-xl ${rolling ? 'text-[color:var(--gold)] animate-[bump_300ms_ease-out]' : ''}`}>{shown}</b>
        </div>
        <span className="text-[10px] font-bold px-1.5 py-1 rounded-md bg-indigo-500/20 ring-1 ring-indigo-400/30 text-indigo-700 dark:text-indigo-200">{t('level', { n: level })}</span>
      </div>
      <div className="text-xs font-bold truncate font-display" aria-live="polite">
        {cascade > 1 ? <span key={`c${cascade}`} className="inline-block text-[color:var(--gold)] animate-[pop_300ms_ease-out]">⚡ {t('combo')} ×{cascade}</span>
          : streakMultiplier > 1 ? <span key={`s${streakMultiplier}`} className="inline-block text-orange-400 animate-[pop_300ms_ease-out]">🔥 {t('streak', { m: streakMultiplier })}</span>
          : danger ? <span className="text-rose-500 animate-pulse">⚠ {t('danger')}</span> : ''}
      </div>
      <div className="flex gap-1.5">
        <button onClick={onBroadcast} className={`${btn} relative`} aria-label={t('broadcast')} title={t('broadcast')}>
          📺{newsCount > 0 ? <span key={newsCount} className="absolute -top-1.5 -right-1.5 text-[10px] min-w-5 h-5 px-1 rounded-full bg-[color:var(--accent)] text-white leading-5 font-bold animate-[bump_400ms_ease-out]">{newsCount}</span> : null}
        </button>
        <button onClick={onPause} className={btn} aria-label={t('pause')} title={t('pause')}>⏸</button>
      </div>
    </header>
  )
}
