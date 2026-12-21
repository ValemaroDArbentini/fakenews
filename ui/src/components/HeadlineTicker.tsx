// 📄 Назначение: Плашка «СРОЧНО» + бегущая строка из сгоревших рядов; клик открывает эфир; Путь: /ui/src/components/HeadlineTicker.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'
import type { Bonus } from '../api/api'

export type Headline = { id: string, phrase: string, reaction: string, score?: number, bonuses?: Bonus[], saved?: boolean }

export function HeadlineTicker({ items, onOpen }:{ items: Headline[], onOpen: () => void }) {
  const { t } = useTranslation()
  const last = items[0]
  const rest = items.slice(1, 8)
  const strip = rest.map(h => `🗞️ ${h.phrase} — ${h.reaction}`).join('     ✦     ')
  return (
    <button onClick={onOpen} className="relative z-[1] block w-full text-left bg-[#0a0a12] text-white overflow-hidden border-y border-black" aria-live="polite">
      <div className="flex items-stretch min-h-[52px]">
        <div className="shrink-0 flex flex-col justify-center px-2.5 bg-gradient-to-b from-[#ff3355] to-[#c8102e] font-display font-black text-[11px] uppercase tracking-wider shadow-[6px_0_14px_rgba(0,0,0,.5)]">
          <span><span className="live-dot">●</span> {t('live')}</span>
          <span className="text-[9px] font-bold opacity-80">{t('breaking')}</span>
        </div>
        <div className="flex-1 min-w-0 px-3 py-1.5">
          {last ? (
            <div key={last.id} className="animate-[slidein_400ms_ease-out]">
              <div className="font-paper font-bold leading-tight truncate text-[15px]">
                {last.phrase}{last.score ? <span className="ml-2 font-display text-[11px] text-[color:var(--gold)]">+{last.score}</span> : null}
              </div>
              <div className="font-paper italic text-xs text-neutral-400 truncate">— {last.reaction}</div>
            </div>
          ) : (
            <div className="text-[11px] leading-snug text-neutral-400 h-full flex items-center">📡 {t('on_air_empty')}</div>
          )}
        </div>
      </div>
      {strip ? (
        <div className="bg-[#ffc531] text-[#1b1200] text-[11px] font-bold h-5 leading-5 overflow-hidden whitespace-nowrap">
          <div className="marquee" style={{ ['--marquee-dur' as any]: `${Math.max(14, strip.length / 6)}s` }}>
            <span>{strip}</span><span aria-hidden>{strip}</span>
          </div>
        </div>
      ) : null}
    </button>
  )
}
