// 📄 Назначение: Инициализация i18n (ru/en/es); выбор языка: сохранённый → Telegram → браузер; Путь: /ui/src/i18n/index.ts
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ru from './ru.json'
import en from './en.json'
import es from './es.json'

export const LANGUAGES = [
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
] as const
const SUPPORTED = LANGUAGES.map(l => l.code) as string[]
const LANG_KEY = 'fakenews.lang'

const pick = (v?: string | null) => (v && SUPPORTED.includes(v.slice(0, 2)) ? v.slice(0, 2) : undefined)
const tgLang = (window as any).Telegram?.WebApp?.initDataUnsafe?.user?.language_code as string | undefined

i18n.use(initReactI18next).init({
  resources: { ru: { translation: ru }, en: { translation: en }, es: { translation: es } },
  lng: pick(localStorage.getItem(LANG_KEY)) ?? pick(tgLang) ?? pick(window.navigator.language) ?? 'ru',
  fallbackLng: 'ru',
  interpolation: { escapeValue: false }
})
i18n.on('languageChanged', l => { localStorage.setItem(LANG_KEY, l); document.documentElement.lang = l })
document.documentElement.lang = i18n.language

export default i18n
