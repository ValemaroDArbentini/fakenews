// 📄 Назначение: Диалог паузы с краткими правилами; Путь: /ui/src/components/dialogs/PauseDialog.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'

export function PauseDialog({ open, onClose }:{ open:boolean, onClose:()=>void }) {
  const { t } = useTranslation()
  if (!open) return null
  return (
    <div className="fixed inset-0 z-20 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl p-5 w-full max-w-sm" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-semibold mb-2">{t('pause')}</h2>
        <ul className="text-sm text-neutral-700 space-y-1 mb-4 list-disc pl-5">
          <li>{t('rules_1')}</li>
          <li>{t('rules_2')}</li>
          <li>{t('rules_3')}</li>
          <li className="hidden sm:list-item">{t('rules_keys')}</li>
        </ul>
        <div className="flex justify-end">
          <button onClick={onClose} autoFocus className="px-3 py-2 rounded-xl border bg-amber-400 border-amber-500 font-semibold">{t('continue')}</button>
        </div>
      </div>
    </div>
  )
}
