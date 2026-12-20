// 📄 Назначение: Превью следующего слоя и счётчик ходов до его подъёма; Путь: /ui/src/components/NextLayer.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'
import { lenStyle, PITCH } from './Board'

export function NextLayer({ layer, turnsLeft, interval }:{ layer:{ x:number, word:string }[], turnsLeft:number, interval:number }) {
  const { t } = useTranslation()
  const everyTurn = interval <= 1          // слой после каждого хода без сгорания — счётчик не нужен
  const urgent = !everyTurn && turnsLeft <= 1
  return (
    <div className="flex flex-col items-start gap-1" aria-label={t('next_layer')}>
      <div className={`text-xs flex items-center gap-1.5 ${urgent ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-neutral-500'}`}>
        {everyTurn ? null : <span className="flex gap-0.5" aria-hidden>
          {Array.from({ length: interval }, (_, i) => (
            <span key={i} className={`inline-block w-2 h-2 rounded-full ${i < turnsLeft ? (urgent ? 'bg-rose-500' : 'bg-neutral-400') : 'bg-neutral-200 dark:bg-neutral-700'}`} />
          ))}
        </span>}
        {t('next_layer')}: {everyTurn ? t('layer_every_turn') : urgent ? t('layer_next_turn') : t('layer_in', { count: turnsLeft })}
      </div>
      <div className="relative rounded-md bg-neutral-200/60 dark:bg-neutral-800/60 opacity-70"
           style={{ width: `calc(11 * ${PITCH} + 2px)`, height: 'calc(var(--tile-size) + 4px)' }}>
        {layer.map((s, i) => {
          const st = lenStyle(s.word.length)
          return (
            <div key={i} className={`absolute top-[2px] rounded-md border border-dashed flex ${st.bg} ${st.border}`}
                 style={{ left: `calc(${s.x - 1} * ${PITCH} + 2px)`, width: `calc(${s.word.length} * ${PITCH} - 2px)`, height: 'var(--tile-size)' }}>
              {[...s.word].map((ch, j) => (
                <span key={j} className={`flex-1 flex items-center justify-center font-mono font-semibold ${st.text}`} style={{ fontSize: 'calc(var(--tile-size) * 0.5)' }}>{ch}</span>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
