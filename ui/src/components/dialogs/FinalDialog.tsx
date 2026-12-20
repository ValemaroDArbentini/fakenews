// 📄 Назначение: Диалог финала (проигрыш); Путь: /ui/src/components/dialogs/FinalDialog.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'
import type { Headline } from '../HeadlineTicker'

export function FinalDialog({ open, score, level, headlines, onAgain, onExit, onShare }:{ open:boolean, score:number, level:number, headlines:Headline[], onAgain:()=>void, onExit:()=>void, onShare:(h:Headline)=>void }) {
  const { t } = useTranslation()
  if (!open) return null
  const best = [...headlines].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 3)
  return (
    <div className="fixed inset-0 z-20 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-xl p-5 w-full max-w-sm">
        <h2 className="text-lg font-semibold mb-1">{t('game_over')}</h2>
        <div className="mb-3 text-sm text-neutral-600 dark:text-neutral-400">{t('score')}: <b className="tabular-nums">{score}</b> · {t('level', { n: level })}</div>
        {best.length ? (
          <div className="mb-4">
            <div className="text-xs uppercase tracking-wider text-neutral-500 mb-1">{t('best_of_air')}</div>
            <ul className="space-y-1 text-sm">
              {best.map(h => (
                <li key={h.id} className="flex gap-2 items-start">
                  <span className="flex-1">🗞️ <b>{h.phrase}</b> <span className="italic text-neutral-500">— {h.reaction}</span></span>
                  <button onClick={() => onShare(h)} className="px-2 rounded-lg border dark:border-neutral-700" aria-label={t('share')}>↗</button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex justify-end gap-2">
          <button onClick={onExit} className="px-3 py-2 rounded-xl border dark:border-neutral-700">{t('enough_for_today')}</button>
          <button onClick={onAgain} autoFocus className="px-3 py-2 rounded-xl border bg-amber-400 border-amber-500 text-neutral-900 font-semibold">{t('play_again')}</button>
        </div>
      </div>
    </div>
  )
}
