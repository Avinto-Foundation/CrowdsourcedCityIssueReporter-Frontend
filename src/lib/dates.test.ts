import { describe, expect, it } from 'vitest'

import { formatDate, formatNepalTime, formatNumber, nepalCalendarDate, nepalToday, toBikramSambat } from './dates'

describe('test environment', () => {
  it('runs in UTC, not the developer machine time zone', () => {
    expect(new Date('2025-04-13T18:15:00Z').getTimezoneOffset()).toBe(0)
  })
})

describe('nepalCalendarDate', () => {
  it('returns the Nepal Time calendar date', () => {
    expect(nepalCalendarDate('2025-04-13T18:15:00Z')).toEqual({ year: 2025, month: 4, day: 14 })
  })
})

describe('toBikramSambat', () => {
  it('converts using Nepal Time day boundaries', () => {
    // Nepali New Year 2082 began at 00:00 NPT on 14 April 2025 (18:15 UTC on the 13th).
    expect(toBikramSambat('2025-04-13T18:14:00Z')).toEqual({ year: 2081, month: 12, day: 31 })
    expect(toBikramSambat('2025-04-13T18:15:00Z')).toEqual({ year: 2082, month: 1, day: 1 })
  })
})

describe('formatDate', () => {
  const newYear = '2025-04-14T06:00:00Z'

  it('formats Bikram Sambat dates in English and Nepali', () => {
    expect(formatDate(newYear, { calendar: 'BS', language: 'en' })).toBe('1 Baisakh 2082')
    expect(formatDate(newYear, { calendar: 'BS', language: 'ne' })).toBe('१ बैशाख २०८२')
  })

  it('formats AD dates in Nepal Time', () => {
    // 20:00 UTC on 31 December is already 1 January in Kathmandu.
    expect(formatDate('2026-12-31T20:00:00Z', { calendar: 'AD', language: 'en' })).toBe('1 Jan 2027')
  })

  it('can include the Nepal Time of day', () => {
    expect(formatDate(newYear, { calendar: 'BS', language: 'en', withTime: true }))
      .toBe('1 Baisakh 2082, 11:45')
  })

  it('rejects invalid dates', () => {
    expect(() => formatDate('not a date', { calendar: 'AD', language: 'en' })).toThrow(RangeError)
  })
})

describe('formatNepalTime', () => {
  it('uses Nepali digits in Nepali', () => {
    expect(formatNepalTime('2025-04-14T06:00:00Z', 'ne')).toBe('११:४५')
  })
})

describe('nepalToday', () => {
  it('returns the Nepal Time date for API filters', () => {
    expect(nepalToday(new Date('2026-12-31T18:15:00Z'))).toBe('2027-01-01')
    expect(nepalToday(new Date('2026-12-31T18:14:00Z'))).toBe('2026-12-31')
  })
})

describe('formatNumber', () => {
  it('uses the language\'s digits', () => {
    expect(formatNumber(1234, 'en')).toBe('1,234')
    expect(formatNumber(21, 'ne')).toBe('२१')
  })

  it('pads register numbers with zeros and no separators', () => {
    expect(formatNumber(7, 'en', 4)).toBe('0007')
    expect(formatNumber(12345, 'en', 4)).toBe('12345')
    expect(formatNumber(7, 'ne', 4)).toBe('०००७')
  })
})
