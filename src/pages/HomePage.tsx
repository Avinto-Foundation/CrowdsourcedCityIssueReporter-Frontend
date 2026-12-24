import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PreferenceSwitcher } from '../components/PreferenceSwitcher'
import { formatDate } from '../lib/dates'
import { usePreferences } from '../lib/preferences'

/** Placeholder home page until the designed screens are built. */
export function HomePage() {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const [today] = useState(() => new Date())

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 p-6">
      <h1 className="text-3xl font-semibold text-slate-900">{t('app.name')}</h1>
      <p className="text-slate-700">{t('app.tagline')}</p>
      <p className="text-slate-700">
        {t('home.today', { date: formatDate(today, { calendar, language }) })}
      </p>
      <PreferenceSwitcher />
    </main>
  )
}
