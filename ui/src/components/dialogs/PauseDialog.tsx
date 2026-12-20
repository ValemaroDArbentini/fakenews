// 📄 Назначение: Пауза: правила, настройки (язык, тема), новая партия/сдаться; Путь: /ui/src/components/dialogs/PauseDialog.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'
import { LANGUAGES } from '../../i18n'
import type { Theme } from '../../lib/settings'

type Props = { open:boolean, onClose:()=>void, theme:Theme, onTheme:(t:Theme)=>void, onGiveUp:()=>void }

export function PauseDialog({ open, onClose, theme, onTheme, onGiveUp }: Props) {
  const { t, i18n } = useTranslation()
  if (!open) return null
  const seg = (active: boolean) => `px-2.5 py-1.5 rounded-lg text-sm border ${active ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900' : 'dark:border-neutral-700'}`
  return (
    <div className="fixed inset-0 z-20 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t('pause')} onClick={onClose}>
      <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-xl p-5 w-full max-w-sm max-h-[90dvh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-semibold mb-2">{t('pause')}</h2>

        <h3 className="text-xs uppercase tracking-wider text-neutral-500 mt-3 mb-1">{t('rules_title')}</h3>
        <ul className="text-sm text-neutral-700 dark:text-neutral-300 space-y-1 list-disc pl-5">
          <li>{t('rules_1')}</li><li>{t('rules_2')}</li><li>{t('rules_3')}</li><li>{t('rules_4')}</li>
          <li className="hidden sm:list-item">{t('rules_keys')}</li>
        </ul>

        <h3 className="text-xs uppercase tracking-wider text-neutral-500 mt-4 mb-1">{t('language')}</h3>
        <div className="flex gap-1.5 flex-wrap">
          {LANGUAGES.map(l => <button key={l.code} className={seg(i18n.language === l.code)} onClick={() => void i18n.changeLanguage(l.code)}>{l.label}</button>)}
        </div>
        <p className="text-xs text-neutral-500 mt-1">{t('language_note')}</p>

        <h3 className="text-xs uppercase tracking-wider text-neutral-500 mt-4 mb-1">{t('theme')}</h3>
        <div className="flex gap-1.5 flex-wrap">
          {(['system', 'light', 'dark'] as Theme[]).map(k => <button key={k} className={seg(theme === k)} onClick={() => onTheme(k)}>{t(`theme_${k}`)}</button>)}
        </div>

        <div className="flex justify-between gap-2 mt-5">
          <button onClick={onGiveUp} className="px-3 py-2 rounded-xl border text-rose-600 border-rose-300 dark:border-rose-800">{t('give_up')}</button>
          <button onClick={onClose} autoFocus className="px-3 py-2 rounded-xl border bg-amber-400 border-amber-500 text-neutral-900 font-semibold">{t('continue')}</button>
        </div>
      </div>
    </div>
  )
}
