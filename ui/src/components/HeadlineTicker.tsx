// 📄 Назначение: Лента «экстренных новостей» из сгоревших рядов; клик открывает эфир; Путь: /ui/src/components/HeadlineTicker.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'
import type { Bonus } from '../api/api'

export type Headline = { id: string, phrase: string, reaction: string, score?: number, bonuses?: Bonus[], saved?: boolean }

export function HeadlineTicker({ items, onOpen }:{ items: Headline[], onOpen: () => void }) {
  const { t } = useTranslation()
  const last = items[0]
  return (
    <button onClick={onOpen} className="block w-full text-left bg-neutral-900 text-white px-3 py-2 min-h-[56px] dark:bg-black" aria-live="polite">
      {last ? (
        <div key={last.id} className="animate-[slidein_400ms_ease-out]">
          <div className="text-[11px] font-bold uppercase tracking-widest text-rose-400">🔴 {t('breaking')}{last.score ? <span className="ml-2 text-amber-300">+{last.score}</span> : null}</div>
          <div className="font-semibold leading-tight truncate">{last.phrase}</div>
          <div className="text-xs italic text-neutral-400 truncate">— {last.reaction}</div>
        </div>
      ) : (
        <div className="text-xs text-neutral-400 leading-[40px]">📡 {t('on_air_empty')}</div>
      )}
    </button>
  )
}
