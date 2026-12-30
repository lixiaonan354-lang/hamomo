import { sky } from './sky'
import { constellation } from './constellation'
import { analysis } from './analysis'
import { showcase } from './showcase'
import { plaza } from './plaza'
import { engineering } from './engineering'
import { intake } from './intake'
import { society } from './society'
import { locales, type Locale } from '@hamomo/shared'
import i18n from 'i18next'
import { initReactI18next, useTranslation } from 'react-i18next'
import { shell } from './shell'

export const languageNames: Record<Locale, string> = {
  'en-US': 'English',
  'ja-JP': '日本語',
  'zh-CN': '简体中文',
}
export const shortNames: Record<Locale, string> = { 'en-US': 'EN', 'ja-JP': '日本語', 'zh-CN': '中文' }
export const catalog = {
  ...sky,
  ...constellation,
  ...analysis,
  ...showcase,
  ...shell,
  ...society,
  ...intake,
  ...engineering,
  ...plaza,
} satisfies Record<string, readonly [string, string, string]>
export type MessageKey = keyof typeof catalog

export function preference(key: string, value?: string) {
  try {
    if (value !== undefined) localStorage.setItem('hamomo.' + key, value)
    return localStorage.getItem('hamomo.' + key)
  } catch {
    return null
  }
}
export function getLocale(lang: string): Locale {
  if (lang.startsWith('zh')) return 'zh-CN'
  if (lang.startsWith('ja')) return 'ja-JP'
  return 'en-US'
}
const locale = getLocale(preference('language') || navigator.language)
void i18n.use(initReactI18next).init({
  resources: Object.fromEntries(
    locales.map((lang, i) => [
      lang,
      { translation: Object.fromEntries(Object.entries(catalog).map(([k, v]) => [k, v[i]])) },
    ]),
  ),
  lng: locale,
  fallbackLng: 'en-US',
  supportedLngs: locales,
  initAsync: false,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
})
document.documentElement.lang = locale
export function setLocale(locale: Locale) {
  document.documentElement.lang = locale
  preference('language', locale)
  void i18n.changeLanguage(locale)
}
export function useCopy() {
  const { t, i18n } = useTranslation()
  const locale = getLocale(i18n.language)
  return { locale, t: (key: MessageKey, vars?: Record<string, string | number>) => t(key, vars ?? {}) }
}
