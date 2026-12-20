// 📄 Назначение: Лента «экстренных новостей» из сгоревших рядов; Путь: /ui/src/components/HeadlineTicker.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'

export type Headline = { phrase: string, reaction: string }

export function HeadlineTicker({ items }:{ items: Headline[] }) {
  const { t } = useTranslation()
  const last = items[0]
  return (
    <div className="bg-neutral-900 text-white px-3 py-2 min-h-[52px]" aria-live="polite">
      {last ? (
        <div key={last.phrase + last.reaction} className="animate-[slidein_400ms_ease-out]">
          <div className="text-[11px] font-bold uppercase tracking-widest text-rose-400">🔴 {t('breaking')}</div>
          <div className="font-semibold leading-tight truncate">{last.phrase}</div>
          <div className="text-xs italic text-neutral-400 truncate">— {last.reaction}</div>
        </div>
      ) : (
        <div className="text-xs text-neutral-400 leading-[36px]">📡 {t('on_air_empty')}</div>
      )}
    </div>
  )
}
