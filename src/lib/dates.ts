/**
 * Date display for Civic Valley.
 *
 * The API returns timestamps in UTC. They are shown in Nepal Time, in the
 * Bikram Sambat (BS) calendar by default or the Gregorian (AD) calendar.
 */
import NepaliDate from 'nepali-date-converter'

export const NEPAL_TIME_ZONE = 'Asia/Kathmandu'

export type Calendar = 'BS' | 'AD'
export type Language = 'en' | 'ne'

export interface DateDisplayOptions {
  calendar: Calendar
  language: Language
  withTime?: boolean
}

function toDate(value: string | Date): Date {
  const date = value instanceof Date ? value : new Date(value)

  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Invalid date: ${String(value)}`)
  }

  return date
}

function locale(language: Language): string {
  return language === 'ne' ? 'ne-NP' : 'en-GB'
}

/** Time of day in Nepal Time, for example "14:05" or "१४:०५". */
export function formatNepalTime(value: string | Date, language: Language): string {
  return new Intl.DateTimeFormat(locale(language), {
    timeZone: NEPAL_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(toDate(value))
}

/** The calendar date (AD) in Nepal Time as year, month (1-12) and day. */
export function nepalCalendarDate(value: string | Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: NEPAL_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(toDate(value))
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value)

  return { year: part('year'), month: part('month'), day: part('day') }
}

function toNepaliDate(value: string | Date): NepaliDate {
  // nepali-date-converter reads the device's local calendar date, so give it
  // the Nepal Time date at local noon instead of the original moment.
  const { year, month, day } = nepalCalendarDate(value)

  return new NepaliDate(new Date(year, month - 1, day, 12))
}

/** The Bikram Sambat date in Nepal Time as year, month (1-12) and day. */
export function toBikramSambat(value: string | Date): { year: number; month: number; day: number } {
  const bs = toNepaliDate(value).getBS()

  return { year: bs.year, month: bs.month + 1, day: bs.date }
}

/**
 * Format a UTC timestamp for display, for example
 * "9 Poush 2083" (BS, English), "९ पुष २०८३" (BS, Nepali) or "24 Dec 2026" (AD).
 */
export function formatDate(value: string | Date, options: DateDisplayOptions): string {
  const date = toDate(value)
  let formatted: string

  if (options.calendar === 'BS') {
    const nepaliDate = toNepaliDate(date)
    formatted = options.language === 'ne'
      ? nepaliDate.format('D MMMM YYYY', 'np')
      : nepaliDate.format('D MMMM YYYY', 'en')
  } else {
    formatted = new Intl.DateTimeFormat(locale(options.language), {
      timeZone: NEPAL_TIME_ZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date)
  }

  return options.withTime ? `${formatted}, ${formatNepalTime(date, options.language)}` : formatted
}

/**
 * Format a number with the language's digits (Devanagari for Nepali).
 * With `minDigits`, pad it with leading zeros and leave out separators, as in a register number.
 */
export function formatNumber(value: number, language: Language, minDigits?: number): string {
  const options: Intl.NumberFormatOptions = minDigits ? { minimumIntegerDigits: minDigits, useGrouping: false } : {}
  return new Intl.NumberFormat(locale(language), options).format(value)
}

/** Today's calendar date in Nepal Time as YYYY-MM-DD (AD), for API date filters. */
export function nepalToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: NEPAL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}
