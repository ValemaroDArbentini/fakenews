// 📄 Назначение: Нижняя панель: следующее слово, ◀ ▶ (план сдвига), «Ход», подсказка; 📍 Путь: /ui/src/components/MovePad.tsx
import React from 'react'
import { useTranslation } from 'react-i18next'

type Props = {
  disabled: boolean, canLeft: boolean, canRight: boolean, offset: number, hasFigures: boolean, hintsLeft: number, hintBusy: boolean,
  onLeft: () => void, onRight: () => void, onCommit: () => void, onNext: () => void, onHint: () => void
}

// Одна кнопка — один шаг планирования; ход совершается только кнопкой «Ход»
export function MovePad({ disabled, canLeft, canRight, offset, hasFigures, hintsLeft, hintBusy, onLeft, onRight, onCommit, onNext, onHint }: Props) {
  const { t } = useTranslation()
  const btn = 'h-12 min-w-12 px-3 rounded-2xl border shadow bg-white text-lg active:scale-95 transition ' +
    'dark:bg-neutral-800 dark:border-neutral-700 disabled:bg-neutral-100 disabled:text-neutral-400 disabled:shadow-none ' +
    'dark:disabled:bg-neutral-900 dark:disabled:text-neutral-600'
  return (
    <nav className="flex gap-2 items-center justify-center p-3 border-t sticky bottom-0 bg-white/80 backdrop-blur dark:bg-neutral-900/80 dark:border-neutral-800"
         style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
      <button className={btn} onClick={onNext} disabled={!hasFigures} aria-label={t('next_word')} title={t('next_word')}>⇅</button>
      <button className={btn} onClick={onLeft} disabled={disabled || !canLeft} aria-label={t('move_left')}>◀</button>
      <button className={`${btn} font-semibold text-base ${offset !== 0 && !disabled ? '!bg-amber-400 !border-amber-500 !text-neutral-900' : ''}`}
              onClick={onCommit} disabled={disabled || offset === 0}>
        {t('commit')}{offset !== 0 ? ` ${offset > 0 ? '→' : '←'}${Math.abs(offset)}` : ''}
      </button>
      <button className={btn} onClick={onRight} disabled={disabled || !canRight} aria-label={t('move_right')}>▶</button>
      <button className={`${btn} relative`} onClick={onHint} disabled={hintBusy || hintsLeft <= 0 || !hasFigures}
              aria-label={`${t('hint')} (${hintsLeft})`} title={hintsLeft > 0 ? t('hint') : t('hint_none')}>
        💡<span className="absolute -top-1 -right-1 text-[10px] min-w-4 h-4 px-1 rounded-full bg-amber-500 text-white leading-4">{hintsLeft}</span>
      </button>
    </nav>
  )
}
