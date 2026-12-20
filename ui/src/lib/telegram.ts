// 📄 Назначение: Интеграция с Telegram Mini App (тема, BackButton, вибро, «поделиться»). Вне Telegram — тихие заглушки.
// 📍 Путь: /ui/src/lib/telegram.ts

type TgWebApp = {
  ready(): void
  expand(): void
  colorScheme?: 'light' | 'dark'
  themeParams?: Record<string, string>
  initDataUnsafe?: { user?: { language_code?: string } }
  BackButton?: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void }
  HapticFeedback?: { impactOccurred(s: 'light' | 'medium' | 'heavy'): void; notificationOccurred(t: 'success' | 'warning' | 'error'): void }
  openTelegramLink?(url: string): void
  onEvent?(e: string, cb: () => void): void
}

const isTelegram = () => typeof window !== 'undefined' && /tgWebApp/i.test(window.location.hash + window.location.search)
export const tg = (): TgWebApp | undefined => (window as any).Telegram?.WebApp

// Скрипт Telegram подгружаем только внутри Telegram — в обычном браузере лишний запрос не нужен
export function loadTelegram(): Promise<TgWebApp | undefined> {
  if (!isTelegram()) return Promise.resolve(undefined)
  if (tg()) return Promise.resolve(tg())
  return new Promise(resolve => {
    const s = document.createElement('script')
    s.src = 'https://telegram.org/js/telegram-web-app.js'
    s.onload = () => { const w = tg(); try { w?.ready(); w?.expand() } catch { /* старый клиент */ } resolve(w) }
    s.onerror = () => resolve(undefined)
    document.head.appendChild(s)
  })
}

export function telegramLanguage(): string | undefined { return tg()?.initDataUnsafe?.user?.language_code }

export function haptic(kind: 'move' | 'burn' | 'over' | 'blocked') {
  const h = tg()?.HapticFeedback
  if (h) {
    if (kind === 'move') h.impactOccurred('light')
    else if (kind === 'burn') h.notificationOccurred('success')
    else if (kind === 'over') h.notificationOccurred('error')
    else h.notificationOccurred('warning')
  } else if (kind !== 'move' && 'vibrate' in navigator) {
    try { navigator.vibrate(kind === 'burn' ? 30 : 60) } catch { /* нет вибро */ }
  }
}

// Кнопка «Назад» Telegram закрывает открытый диалог
export function bindBackButton(active: boolean, onBack: () => void): () => void {
  const b = tg()?.BackButton
  if (!b) return () => {}
  if (active) { b.show(); b.onClick(onBack) } else b.hide()
  return () => { b.offClick(onBack) }
}

export type ShareResult = 'shared' | 'copied' | 'failed'
export async function shareText(text: string): Promise<ShareResult> {
  const url = window.location.origin
  const w = tg()
  if (w?.openTelegramLink) {
    w.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`)
    return 'shared'
  }
  if (navigator.share) {
    try { await navigator.share({ text, url }); return 'shared' } catch { /* отменено */ }
  }
  try { await navigator.clipboard.writeText(`${text} ${url}`); return 'copied' } catch { return 'failed' }
}
