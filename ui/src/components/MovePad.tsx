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
  const btn = 'key h-14 min-w-14 px-3 rounded-2xl text-xl font-display'
  const ready = offset !== 0 && !disabled
  return (
    <nav className="panel relative z-10 flex gap-2 items-center justify-center p-3 sticky bottom-0 border-x-0 border-b-0"
         style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
      <button className={btn} onClick={onNext} disabled={!hasFigures} aria-label={t('next_word')} title={t('next_word')}>⇅</button>
      <button className={btn} onClick={onLeft} disabled={disabled || !canLeft} aria-label={t('move_left')}>◀</button>
      <button className={`${btn} min-w-[96px] !text-sm font-black uppercase tracking-wide ${ready ? 'key-hot' : ''}`}
              onClick={onCommit} disabled={disabled || offset === 0}>
        {t('commit')}{offset !== 0 ? <span className="ml-1 tabular-nums">{offset > 0 ? '→' : '←'}{Math.abs(offset)}</span> : ''}
      </button>
      <button className={btn} onClick={onRight} disabled={disabled || !canRight} aria-label={t('move_right')}>▶</button>
      <button className={`${btn} relative`} onClick={onHint} disabled={hintBusy || hintsLeft <= 0 || !hasFigures}
              aria-label={`${t('hint')} (${hintsLeft})`} title={hintsLeft > 0 ? t('hint') : t('hint_none')}>
        💡<span className="absolute -top-1.5 -right-1.5 text-[10px] min-w-5 h-5 px-1 rounded-full bg-[color:var(--gold)] text-neutral-900 leading-5 font-bold">{hintsLeft}</span>
      </button>
    </nav>
  )
}
