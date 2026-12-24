import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import type { Language } from '../lib/dates'
import en from './locales/en.json'
import ne from './locales/ne.json'

export const LANGUAGES: Language[] = ['en', 'ne']
export const LANGUAGE_STORAGE_KEY = 'civic-valley.language'

export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'ne'
}

function storedLanguage(): Language {
  const value = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)

  return isLanguage(value) ? value : 'en'
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, ne: { translation: ne } },
  lng: storedLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

document.documentElement.lang = i18n.language

i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language

  if (isLanguage(language)) {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  }
})

export default i18n
