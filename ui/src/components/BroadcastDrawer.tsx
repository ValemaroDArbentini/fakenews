// 📄 Назначение: «Эфир»: все заголовки партии и избранное, с сохранением и «поделиться»; Путь: /ui/src/components/BroadcastDrawer.tsx
import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Headline } from './HeadlineTicker'
import type { SavedHeadline } from '../lib/settings'

type Props = {
  open: boolean, onClose: () => void, items: Headline[], saved: SavedHeadline[],
  onToggleSave: (h: Headline) => void, onShare: (h: { phrase: string, reaction: string }) => void
}

export function BroadcastDrawer({ open, onClose, items, saved, onToggleSave, onShare }: Props) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'game' | 'saved'>('game')
  if (!open) return null
  const savedIds = new Set(saved.map(s => s.id))
  const list: Headline[] = tab === 'game' ? items : saved.map(s => ({ id: s.id, phrase: s.phrase, reaction: s.reaction }))
  const tabBtn = (k: 'game' | 'saved', label: string) => (
    <button role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
      className={`px-3 py-1.5 rounded-xl text-sm ${tab === k ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : 'bg-neutral-100 dark:bg-neutral-800'}`}>{label}</button>
  )
  return (
    <div className="fixed inset-0 z-30 bg-black/40 flex justify-end" onClick={onClose} role="dialog" aria-modal="true" aria-label={t('broadcast')}>
      <aside className="h-full w-full max-w-sm bg-white dark:bg-neutral-900 shadow-xl flex flex-col animate-[drawer_220ms_ease-out]" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-3 border-b dark:border-neutral-800">
          <h2 className="font-semibold">📺 {t('broadcast')}</h2>
          <button onClick={onClose} className="h-9 px-3 rounded-xl border dark:border-neutral-700" autoFocus>{t('close')}</button>
        </div>
        <div className="flex gap-2 p-3" role="tablist">{tabBtn('game', `${t('this_game')} · ${items.length}`)}{tabBtn('saved', `${t('saved')} · ${saved.length}`)}</div>
        <ul className="flex-1 overflow-y-auto px-3 pb-3 space-y-2">
          {list.length === 0 ? <li className="text-sm text-neutral-500 py-6 text-center">{tab === 'saved' ? t('nothing_saved') : t('on_air_empty')}</li> : null}
          {list.map(h => (
            <li key={h.id} className="rounded-xl border dark:border-neutral-800 p-2.5">
              <div className="font-semibold leading-tight">🗞️ {h.phrase}</div>
              <div className="text-xs italic text-neutral-500">— {h.reaction}</div>
              <div className="mt-1.5 flex items-center gap-2 text-xs">
                {h.score ? <span className="text-amber-600 font-semibold">+{h.score}</span> : null}
                {(h.bonuses ?? []).map(b => <span key={b} className="px-1.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">{t(`bonus_${b}`)}</span>)}
                <span className="flex-1" />
                <button onClick={() => onToggleSave(h)} className="h-8 px-2 rounded-lg border dark:border-neutral-700" aria-label={savedIds.has(h.id) ? t('unsave') : t('save')}>
                  {savedIds.has(h.id) ? '★' : '☆'}
                </button>
                <button onClick={() => onShare(h)} className="h-8 px-2 rounded-lg border dark:border-neutral-700" aria-label={t('share')}>↗</button>
              </div>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  )
}
