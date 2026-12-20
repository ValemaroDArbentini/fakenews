// 📄 Назначение: Нижняя панель: планируем сдвиг ◀ ▶ и подтверждаем ход; 📍 Путь: /ui/src/components/MovePad.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'

type Props = {
  disabled: boolean, canLeft: boolean, canRight: boolean, offset: number, hasFigures: boolean,
  onLeft: () => void, onRight: () => void, onCommit: () => void, onNext: () => void
}

// Одна кнопка — один шаг планирования; ход совершается только кнопкой «Ход» (каждый ход поднимает новый слой)
export function MovePad({ disabled, canLeft, canRight, offset, hasFigures, onLeft, onRight, onCommit, onNext }: Props) {
  const { t } = useTranslation()
  const btn = 'h-12 min-w-12 px-4 rounded-2xl border shadow bg-white text-lg disabled:opacity-40 disabled:shadow-none active:scale-95 transition'
  return (
    <div className="flex gap-2 items-center justify-center p-3 border-t sticky bottom-0 bg-white/80 backdrop-blur"
         style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
      <button className={btn} onClick={onNext} disabled={!hasFigures} aria-label={t('next_word')} title={t('next_word')}>⇅</button>
      <button className={btn} onClick={onLeft} disabled={disabled || !canLeft} aria-label={t('move_left')}>◀</button>
      <button className={`${btn} font-semibold text-base ${offset !== 0 ? 'bg-amber-400 border-amber-500' : ''}`}
              onClick={onCommit} disabled={disabled || offset === 0}>
        {t('commit')}{offset !== 0 ? ` ${offset > 0 ? '→' : '←'}${Math.abs(offset)}` : ''}
      </button>
      <button className={btn} onClick={onRight} disabled={disabled || !canRight} aria-label={t('move_right')}>▶</button>
    </div>
  )
}
