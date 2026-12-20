// 📄 Назначение: Верхняя панель: счёт, уровень, серия, эфир, пауза; Путь: /ui/src/components/Toolbar.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'

type Props = { score:number, level:number, streakMultiplier:number, cascade:number, danger:boolean, onPause:()=>void, onBroadcast:()=>void, newsCount:number }

export function Toolbar({ score, level, streakMultiplier, cascade, danger, onPause, onBroadcast, newsCount }: Props) {
  const { t } = useTranslation()
  const btn = 'h-9 min-w-9 px-2 rounded-xl border shadow-sm bg-white dark:bg-neutral-800 dark:border-neutral-700'
  return (
    <header className={`flex items-center justify-between gap-2 px-3 py-2 border-b sticky top-0 z-10 backdrop-blur dark:border-neutral-800
      ${danger ? 'bg-rose-50/90 dark:bg-rose-950/80' : 'bg-white/80 dark:bg-neutral-900/80'}`}>
      <div className="flex items-baseline gap-2 min-w-0">
        <span className="text-sm">{t('score')}: <b className="tabular-nums">{score}</b></span>
        <span className="text-xs px-1.5 py-0.5 rounded-md bg-neutral-200 dark:bg-neutral-700">{t('level', { n: level })}</span>
      </div>
      <div className="text-sm font-semibold truncate" aria-live="polite">
        {cascade > 1 ? <span className="text-amber-600">{t('combo')} ×{cascade}</span>
          : streakMultiplier > 1 ? <span className="text-amber-600">🔥 {t('streak', { m: streakMultiplier })}</span>
          : danger ? <span className="text-rose-600 dark:text-rose-400">{t('danger')}</span> : ''}
      </div>
      <div className="flex gap-1.5">
        <button onClick={onBroadcast} className={`${btn} relative`} aria-label={t('broadcast')} title={t('broadcast')}>
          📺{newsCount > 0 ? <span className="absolute -top-1 -right-1 text-[10px] min-w-4 h-4 px-1 rounded-full bg-rose-600 text-white leading-4">{newsCount}</span> : null}
        </button>
        <button onClick={onPause} className={btn} aria-label={t('pause')} title={t('pause')}>⏸</button>
      </div>
    </header>
  )
}
