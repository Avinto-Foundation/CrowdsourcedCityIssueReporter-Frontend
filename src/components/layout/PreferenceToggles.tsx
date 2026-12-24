import { useTranslation } from 'react-i18next'

import type { Calendar, Language } from '../../lib/dates'
import { usePreferences } from '../../lib/preferences'

interface ToggleOption<T extends string> {
  value: T
  label: string
  lang?: string
  title?: string
}

interface SegmentedToggleProps<T extends string> {
  label: string
  options: ToggleOption<T>[]
  value: T
  onChange: (value: T) => void
}

/** A small group of buttons where exactly one is pressed, as in the design's language selector. */
function SegmentedToggle<T extends string>({ label, options, value, onChange }: SegmentedToggleProps<T>) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-base border border-neutral-border bg-warm-ivory p-0.5">
      {options.map((option) => {
        const pressed = option.value === value

        return (
          <button
            key={option.value}
            type="button"
            lang={option.lang}
            title={option.title}
            aria-pressed={pressed}
            onClick={() => onChange(option.value)}
            className={
              pressed
                ? 'rounded-sm border border-neutral-border bg-white px-2.5 py-1 text-label-sm text-main-text transition-colors duration-150'
                : 'rounded-sm border border-transparent px-2.5 py-1 text-label-sm text-warm-taupe transition-colors duration-150 hover:text-main-text'
            }
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/** Switch between English and Nepali. */
export function LanguageToggle() {
  const { t } = useTranslation()
  const { language, setLanguage } = usePreferences()
  const options: ToggleOption<Language>[] = [
    { value: 'en', label: t('language.en'), lang: 'en' },
    { value: 'ne', label: t('language.ne'), lang: 'ne' },
  ]

  return <SegmentedToggle label={t('language.label')} options={options} value={language} onChange={setLanguage} />
}

/** Switch between Bikram Sambat and Gregorian dates. */
export function CalendarToggle() {
  const { t } = useTranslation()
  const { calendar, setCalendar } = usePreferences()
  const options: ToggleOption<Calendar>[] = [
    { value: 'BS', label: t('calendar.BS'), title: t('calendar.BSLong') },
    { value: 'AD', label: t('calendar.AD'), title: t('calendar.ADLong') },
  ]

  return <SegmentedToggle label={t('calendar.label')} options={options} value={calendar} onChange={setCalendar} />
}
