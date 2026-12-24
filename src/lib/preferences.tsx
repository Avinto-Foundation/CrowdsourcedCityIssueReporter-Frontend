import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { isLanguage } from '../i18n'
import type { Calendar, Language } from './dates'

export const CALENDAR_STORAGE_KEY = 'civic-valley.calendar'

interface Preferences {
  language: Language
  calendar: Calendar
  setLanguage: (language: Language) => void
  setCalendar: (calendar: Calendar) => void
}

const PreferencesContext = createContext<Preferences | null>(null)

function storedCalendar(): Calendar {
  // Bikram Sambat is the default calendar.
  return window.localStorage.getItem(CALENDAR_STORAGE_KEY) === 'AD' ? 'AD' : 'BS'
}

/** Interface language and calendar choice, saved on this device. */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation()
  const [calendar, setCalendarState] = useState<Calendar>(storedCalendar)
  const language: Language = isLanguage(i18n.language) ? i18n.language : 'en'

  const value = useMemo<Preferences>(() => ({
    language,
    calendar,
    setLanguage: (next) => {
      void i18n.changeLanguage(next)
    },
    setCalendar: (next) => {
      window.localStorage.setItem(CALENDAR_STORAGE_KEY, next)
      setCalendarState(next)
    },
  }), [calendar, i18n, language])

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

// eslint-disable-next-line react/only-export-components -- the hook belongs with its provider
export function usePreferences(): Preferences {
  const preferences = useContext(PreferencesContext)

  if (!preferences) {
    throw new Error('usePreferences must be used inside PreferencesProvider.')
  }

  return preferences
}
