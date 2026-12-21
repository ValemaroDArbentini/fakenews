// 📄 Назначение: Пауза: правила, настройки (язык, тема), новая партия/сдаться; Путь: /ui/src/components/dialogs/PauseDialog.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'
import { LANGUAGES } from '../../i18n'
import type { Theme } from '../../lib/settings'

type Props = { open:boolean, onClose:()=>void, theme:Theme, onTheme:(t:Theme)=>void, sound:boolean, onSound:(on:boolean)=>void, onGiveUp:()=>void }

export function PauseDialog({ open, onClose, theme, onTheme, sound, onSound, onGiveUp }: Props) {
  const { t, i18n } = useTranslation()
  if (!open) return null
  const seg = (active: boolean) => `key px-2.5 py-1.5 rounded-lg text-xs ${active ? 'key-hot' : ''}`
  return (
    <div className="fixed inset-0 z-20 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t('pause')} onClick={onClose}>
      <div className="panel !bg-[color:var(--bg)] rounded-2xl shadow-2xl p-5 w-full max-w-sm max-h-[90dvh] overflow-y-auto animate-[pop_250ms_ease-out]" onClick={e => e.stopPropagation()}>
        <h2 className="font-display font-black uppercase text-xl mb-2">⏸ {t('pause')}</h2>

        <h3 className="text-[10px] font-bold uppercase tracking-widest text-[color:var(--ink-dim)] mt-3 mb-1">{t('rules_title')}</h3>
        <ul className="font-paper text-sm space-y-1 list-disc pl-5">
          <li>{t('rules_1')}</li><li>{t('rules_2')}</li><li>{t('rules_3')}</li><li>{t('rules_4')}</li>
          <li className="hidden sm:list-item">{t('rules_keys')}</li>
        </ul>

        <h3 className="text-[10px] font-bold uppercase tracking-widest text-[color:var(--ink-dim)] mt-4 mb-1">{t('language')}</h3>
        <div className="flex gap-1.5 flex-wrap">
          {LANGUAGES.map(l => <button key={l.code} className={seg(i18n.language === l.code)} onClick={() => void i18n.changeLanguage(l.code)}>{l.label}</button>)}
        </div>
        <p className="text-[10px] text-[color:var(--ink-dim)] mt-1">{t('language_note')}</p>

        <h3 className="text-[10px] font-bold uppercase tracking-widest text-[color:var(--ink-dim)] mt-4 mb-1">{t('theme')}</h3>
        <div className="flex gap-1.5 flex-wrap">
          {(['system', 'light', 'dark'] as Theme[]).map(k => <button key={k} className={seg(theme === k)} onClick={() => onTheme(k)}>{t(`theme_${k}`)}</button>)}
        </div>

        <h3 className="text-[10px] font-bold uppercase tracking-widest text-[color:var(--ink-dim)] mt-4 mb-1">{t('sound')}</h3>
        <div className="flex gap-1.5 flex-wrap">
          <button className={seg(sound)} onClick={() => onSound(true)}>🔊 {t('sound_on')}</button>
          <button className={seg(!sound)} onClick={() => onSound(false)}>🔇 {t('sound_off')}</button>
        </div>

        <div className="flex justify-between gap-2 mt-5">
          <button onClick={onGiveUp} className="key px-3 py-2 rounded-xl text-xs text-rose-500">{t('give_up')}</button>
          <button onClick={onClose} autoFocus className="key key-hot px-4 py-2 rounded-xl text-xs font-black uppercase">{t('continue')}</button>
        </div>
      </div>
    </div>
  )
}
