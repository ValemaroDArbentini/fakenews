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
    <div className="fixed inset-0 z-20 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" onClick={onContinue}>
      <div className="paper rounded-md p-5 w-full max-w-sm text-center animate-[pop_420ms_cubic-bezier(.2,1.4,.4,1)] rotate-[-1deg]" onClick={e => e.stopPropagation()}>
        <div className="font-display font-black text-[10px] uppercase tracking-[.3em] text-[#c8102e]">{t('extra_edition')}</div>
        <div className="border-y-2 border-black my-2 py-1 font-paper font-bold text-3xl leading-none">
          {isLevel ? t('win_level_title', { n: milestone.value - 1 }) : t('win_cascade_title', { n: milestone.value })}
        </div>
        <p className="font-paper italic text-sm text-neutral-600 mb-3">{isLevel ? t('win_level_text', { count: headlines }) : t('win_cascade_text')}</p>
        {best ? <p className="font-paper text-base mb-4 leading-snug">«<b>{best.phrase}</b>» <span className="italic text-neutral-500">— {best.reaction}</span></p> : null}
        <div className="flex justify-center gap-2">
          {best ? <button onClick={() => onShare(best)} className="px-3 py-2 rounded-xl border-2 border-black font-display text-xs font-bold">↗ {t('share')}</button> : null}
          <button onClick={onContinue} autoFocus className="key key-red px-5 py-2 rounded-xl font-display text-xs font-black uppercase">{t('continue')}</button>
        </div>
      </div>
    </div>
  )
}
