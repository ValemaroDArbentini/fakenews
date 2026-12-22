// 📄 Назначение: Финал партии — первая полоса газеты: итог эфира, лучшие заголовки, «Ещё выпуск»; Путь: /ui/src/components/dialogs/FinalDialog.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'
import type { Headline } from '../HeadlineTicker'
import { useCountUp } from '../Toolbar'

export function FinalDialog({ open, score, level, turns, headlines, onAgain, onExit, onShare }:{ open:boolean, score:number, level:number, turns:number, headlines:Headline[], onAgain:()=>void, onExit:()=>void, onShare:(h:Headline)=>void }) {
  const { t, i18n } = useTranslation()
  const shown = useCountUp(open ? score : 0, 1200)
  if (!open) return null
  const best = [...headlines].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
  const [lead, ...rest] = best
  const date = new Date().toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <div className="fixed inset-0 z-20 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label={t('game_over')}>
      <div className="paper rounded-sm p-4 w-full max-w-sm max-h-[92dvh] overflow-y-auto animate-[pop_500ms_cubic-bezier(.2,1.3,.4,1)]">
        {/* Шапка газеты */}
        <div className="text-center border-b-4 border-double border-black pb-1">
          <div className="font-paper font-bold text-4xl leading-none tracking-tight">Fake News</div>
          <div className="flex justify-between text-[9px] uppercase tracking-wider mt-1 font-display">
            <span>{date}</span><span>{t('final_issue', { n: level })}</span>
          </div>
        </div>
        <div className="mt-2 text-center">
          <div className="font-display font-black text-[11px] uppercase tracking-[.25em] text-[#c8102e]">{t('game_over')}</div>
          <div className="font-paper font-bold text-2xl leading-tight">{t('final_title')}</div>
        </div>

        <div className="grid grid-cols-3 gap-1 my-3 text-center border-y border-black py-2">
          <div><div className="font-display font-black text-2xl tabular-nums leading-none">{shown}</div><div className="text-[9px] uppercase tracking-wider mt-1">{t('final_circulation')}</div></div>
          <div className="border-x border-black/30"><div className="font-display font-black text-2xl tabular-nums leading-none">{headlines.length}</div><div className="text-[9px] uppercase tracking-wider mt-1">{t('final_news')}</div></div>
          <div><div className="font-display font-black text-2xl tabular-nums leading-none">{turns}</div><div className="text-[9px] uppercase tracking-wider mt-1">{t('final_turns')}</div></div>
        </div>

        {lead ? (
          <div className="mb-3">
            <div className="font-paper font-bold text-xl leading-tight">«{lead.phrase}»</div>
            <div className="font-paper italic text-sm text-neutral-600 flex items-start gap-2">
              <span className="flex-1">— {lead.reaction}</span>
              <button onClick={() => onShare(lead)} className="px-2 rounded border border-black not-italic font-display text-xs" aria-label={t('share')}>↗</button>
            </div>
          </div>
        ) : <p className="font-paper italic text-sm text-neutral-600 mb-3">{t('final_no_news')}</p>}
        {rest.length ? (
          <ul className="columns-2 gap-3 text-[13px] font-paper mb-3 [column-rule:1px_solid_rgba(0,0,0,.25)]">
            {rest.slice(0, 4).map(h => (
              <li key={h.id} className="break-inside-avoid mb-2 leading-snug">
                <b>{h.phrase}</b> <button onClick={() => onShare(h)} className="text-xs" aria-label={t('share')}>↗</button>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-col gap-2 mt-2">
          <button onClick={onAgain} autoFocus className="key key-red h-14 rounded-xl font-display font-black uppercase text-base">🗞️ {t('play_again')}</button>
          <button onClick={onExit} className="text-xs underline font-display text-neutral-600">{t('enough_for_today')}</button>
        </div>
      </div>
    </div>
  )
}
