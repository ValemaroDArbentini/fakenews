// 📄 Назначение: Win-момент: новый уровень (каждые 5 новостей) или каскад; Путь: /ui/src/components/dialogs/WinDialog.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'
import type { Milestone } from '../../api/api'
import type { Headline } from '../HeadlineTicker'

export function WinDialog({ milestone, headlines, best, onContinue, onShare }:{ milestone: Milestone | null, headlines: number, best?: Headline, onContinue: () => void, onShare: (h: Headline) => void }) {
  const { t } = useTranslation()
  if (!milestone) return null
  const isLevel = milestone.kind === 'level'
  return (
    <div className="fixed inset-0 z-20 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" onClick={onContinue}>
      <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-xl p-5 w-full max-w-sm text-center animate-[pop_300ms_ease-out]" onClick={e => e.stopPropagation()}>
        <div className="text-4xl mb-2" aria-hidden>{isLevel ? '📰' : '⚡'}</div>
        <h2 className="text-lg font-semibold mb-1">{isLevel ? t('win_level_title', { n: milestone.value - 1 }) : t('win_cascade_title', { n: milestone.value })}</h2>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-3">{isLevel ? t('win_level_text', { count: headlines }) : t('win_cascade_text')}</p>
        {best ? <p className="text-sm mb-4">🗞️ <b>{best.phrase}</b> <span className="italic text-neutral-500">— {best.reaction}</span></p> : null}
        <div className="flex justify-center gap-2">
          {best ? <button onClick={() => onShare(best)} className="px-3 py-2 rounded-xl border dark:border-neutral-700">↗ {t('share')}</button> : null}
          <button onClick={onContinue} autoFocus className="px-3 py-2 rounded-xl border bg-amber-400 border-amber-500 text-neutral-900 font-semibold">{t('continue')}</button>
        </div>
      </div>
    </div>
  )
}
