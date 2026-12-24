import { useTranslation } from 'react-i18next'

import type { Calendar, Language } from '../lib/dates'
import { usePreferences } from '../lib/preferences'

const LANGUAGES: Language[] = ['en', 'ne']
const CALENDARS: Calendar[] = ['BS', 'AD']

/** Language and calendar selectors. Placeholder until the layout designs are in. */
export function PreferenceSwitcher() {
  const { t } = useTranslation()
  const { language, calendar, setLanguage, setCalendar } = usePreferences()

  return (
    <div className="flex flex-wrap gap-4 text-sm">
      <label className="flex items-center gap-2">
        {t('language.label')}
        <select
          className="rounded border border-slate-300 px-2 py-1"
          value={language}
          onChange={(event) => setLanguage(event.target.value as Language)}
        >
          {LANGUAGES.map((option) => (
            <option key={option} value={option}>{t(`language.${option}`)}</option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2">
        {t('calendar.label')}
        <select
          className="rounded border border-slate-300 px-2 py-1"
          value={calendar}
          onChange={(event) => setCalendar(event.target.value as Calendar)}
        >
          {CALENDARS.map((option) => (
            <option key={option} value={option}>{t(`calendar.${option}`)}</option>
          ))}
        </select>
      </label>
    </div>
  )
}
