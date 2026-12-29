import { ChevronDown, Globe } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Calendar, Language } from '../../lib/dates'
import { usePreferences } from '../../lib/preferences'

interface Option<T extends string> {
  value: T
  label: string
  lang?: string
}

/** One labelled set of choices where exactly one is picked. */
function ChoiceGroup<T extends string>({ legend, name, options, value, onChange }: {
  legend: string
  name: string
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="@container flex flex-col gap-gutter-xs">
      <legend className="pb-1 text-label-sm font-semibold text-muted">{legend}</legend>
      {/* Side by side where there is room, one per row in the narrow staff sidebar. */}
      <div className="grid grid-cols-1 gap-1 rounded-sm bg-subtle p-1 @min-[15rem]:grid-cols-2">
        {options.map((option) => (
          <label
            key={option.value}
            lang={option.lang}
            className="flex min-h-10 cursor-pointer items-center justify-center rounded-[4px] px-2 text-center text-label-sm text-body transition-colors duration-150 hover:text-ink has-checked:bg-surface has-checked:font-semibold has-checked:text-teal has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-teal"
          >
            <input type="radio" name={name} value={option.value} checked={option.value === value} onChange={() => onChange(option.value)} className="sr-only" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/**
 * One control for the site's language and the calendar dates are shown in.
 * The button shows the current choice; it opens a small panel with both.
 * `inline` opens the panel in place, for the phone menu and the staff sidebar,
 * where a floating panel could be cut off.
 */
export function PreferencesMenu({ inline = false }: { inline?: boolean }) {
  const { t } = useTranslation()
  const { language, setLanguage, calendar, setCalendar } = usePreferences()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const name = useId()
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const languages: Option<Language>[] = [
    { value: 'en', label: t('language.en'), lang: 'en' },
    { value: 'ne', label: t('language.ne'), lang: 'ne' },
  ]
  const calendars: Option<Calendar>[] = [
    { value: 'BS', label: t('preferences.BS') },
    { value: 'AD', label: t('preferences.AD') },
  ]
  const current = `${t(`language.${language}`)} · ${t(`calendar.${calendar}`)}`

  return (
    <div ref={root} className={inline ? 'flex w-full flex-col gap-gutter-sm' : 'relative'}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-10 items-center gap-1.5 self-start rounded-sm px-2 text-label-sm text-body transition-colors duration-150 hover:bg-subtle hover:text-ink aria-expanded:bg-subtle aria-expanded:text-ink"
      >
        <Globe size={16} aria-hidden="true" className="shrink-0 text-muted" />
        <span className="sr-only">{t('preferences.button')}: </span>
        <span>{current}</span>
        <ChevronDown size={16} aria-hidden="true" className={`shrink-0 text-muted transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className={inline
          ? 'flex flex-col gap-gutter-md rounded-sm border border-line bg-surface p-gutter-md'
          : 'absolute right-0 z-40 mt-1 flex w-72 flex-col gap-gutter-md rounded-lg border border-line bg-surface p-gutter-md shadow-lg'}
      >
        <ChoiceGroup legend={t('language.label')} name={`${name}-language`} options={languages} value={language} onChange={setLanguage} />
        <ChoiceGroup legend={t('preferences.dates')} name={`${name}-calendar`} options={calendars} value={calendar} onChange={setCalendar} />
      </div>
    </div>
  )
}
