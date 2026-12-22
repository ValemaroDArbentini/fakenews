// 📄 Назначение: Настройки игрока (тема, язык) и избранные заголовки в localStorage; Путь: /ui/src/lib/settings.ts
import { useEffect, useState } from 'react'
import { tg } from './telegram'

export type Theme = 'system' | 'light' | 'dark'
const THEME_KEY = 'fakenews.theme'
const SAVED_KEY = 'fakenews.saved'

export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem(THEME_KEY) as Theme) || 'system')
  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme)
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const systemDark = tg()?.colorScheme ? tg()!.colorScheme === 'dark' : mq.matches
      const dark = theme === 'dark' || (theme === 'system' && systemDark)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#07080f' : '#efe9dc')
    }
    apply()
    mq.addEventListener('change', apply)
    tg()?.onEvent?.('themeChanged', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  return [theme, setTheme]
}

export type SavedHeadline = { id: string; phrase: string; reaction: string; savedAt: string }
export function loadSaved(): SavedHeadline[] {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]') } catch { return [] }
}
export function storeSaved(list: SavedHeadline[]) { localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 200))) }
