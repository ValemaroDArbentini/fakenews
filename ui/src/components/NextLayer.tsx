// 📄 Назначение: Превью следующего слоя («в следующем выпуске») и счётчик ходов до его подъёма; Путь: /ui/src/components/NextLayer.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'
import { litClass, PITCH } from './Board'

export function NextLayer({ layer, turnsLeft, interval }:{ layer:{ x:number, word:string }[], turnsLeft:number, interval:number }) {
  const { t } = useTranslation()
  const everyTurn = interval <= 1          // слой после каждого хода без сгорания — счётчик не нужен
  const urgent = !everyTurn && turnsLeft <= 1
  return (
    <div className="flex flex-col items-start gap-1" aria-label={t('next_layer')}>
      <div className={`text-[10px] uppercase tracking-widest flex items-center gap-1.5 ${urgent ? 'text-rose-500 font-bold' : 'text-[color:var(--ink-dim)]'}`}>
        <span className="text-[color:var(--accent)]">▲</span>
        {everyTurn ? null : <span className="flex gap-0.5" aria-hidden>
          {Array.from({ length: interval }, (_, i) => (
            <span key={i} className={`inline-block w-2 h-2 rounded-full ${i < turnsLeft ? (urgent ? 'bg-rose-500' : 'bg-indigo-400') : 'bg-black/20'}`} />
          ))}
        </span>}
        {t('next_layer')}: {everyTurn ? t('layer_every_turn') : urgent ? t('layer_next_turn') : t('layer_in', { count: turnsLeft })}
      </div>
      <div className="relative rounded-md bg-black/25 ring-1 ring-[color:var(--panel-border)]"
           style={{ width: `calc(11 * ${PITCH} + 2px)`, height: 'calc(var(--tile-size) + 4px)' }}>
        {layer.map((s, i) => (
          <div key={`${s.x}-${s.word}-${i}`} className={`${litClass(s.word.length)} absolute top-[2px] flex opacity-60 saturate-50 animate-[slidein_300ms_ease-out]`}
               style={{ left: `calc(${s.x - 1} * ${PITCH} + 2px)`, width: `calc(${s.word.length} * ${PITCH} - 2px)`, height: 'var(--tile-size)' }}>
            {[...s.word].map((ch, j) => (
              <span key={j} className="font-type uppercase flex-1 flex items-center justify-center leading-none" style={{ fontSize: 'calc(var(--tile-size) * 0.45)' }}>{ch}</span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
