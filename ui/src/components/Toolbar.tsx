// 📄 Назначение: Верхняя панель (счёт/комбо/пауза); Путь: /ui/src/components/Toolbar.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'

export function Toolbar({ score, combo, onPause, danger }:{ score:number, combo:number, onPause:()=>void, danger?:boolean }) {
  const { t } = useTranslation()
  return (
    <div className={`flex items-center justify-between px-3 py-2 border-b backdrop-blur sticky top-0 z-10 ${danger ? 'bg-rose-50/90' : 'bg-white/80'}`}>
      <div className="text-sm">{t('score')}: <span className="font-semibold tabular-nums">{score}</span></div>
      <div className="text-sm font-semibold text-amber-600" aria-live="polite">
        {combo > 1 ? `${t('combo')} x${combo}` : danger ? <span className="text-rose-600">{t('danger')}</span> : ''}
      </div>
      <button onClick={onPause} className="px-3 py-1 rounded-xl border shadow-sm bg-white" aria-label={t('pause')}>⏸</button>
    </div>
  )
}
