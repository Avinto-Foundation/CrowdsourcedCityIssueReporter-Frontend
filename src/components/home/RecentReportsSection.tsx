import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { formatDate, formatNumber } from '../../lib/dates'
import { districtId, VALLEY_DISTRICTS, type DistrictKey } from '../../lib/districts'
import { listDistricts, listIssues } from '../../lib/issues'
import { usePreferences } from '../../lib/preferences'
import type { PublicIssue } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { StatusBadge } from '../issues/StatusBadge'
import { textLinkClass } from '../ui/buttonStyles'
import { Section } from '../ui/Section'
import { ErrorMessage } from '../forms/ErrorMessage'

const RECENT_COUNT = 6

/** Report numbers are shown with leading zeros, like entries in a ward office register. */
const REGISTER_DIGITS = 4

type Filter = 'all' | DistrictKey

/** One line of the register: number, issue, place, date and status. */
function RegisterRow({ issue }: { issue: PublicIssue }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const nepali = language === 'ne'
  const ward = issue.ward_details
  const cell = 'block md:table-cell md:px-gutter-md md:py-gutter-md md:align-middle'

  return (
    <tr className="block border-b border-line py-gutter-md transition-colors duration-150 last:border-b-0 hover:bg-teal-tint/40 md:table-row md:py-0">
      <td className={`${cell} text-body-md text-muted tabular-nums md:whitespace-nowrap`}>
        {t('issue.number', { number: formatNumber(issue.id, language, REGISTER_DIGITS) })}
      </td>
      <td className={`${cell} py-1`}>
        <Link to={`/issues/${issue.id}`} className="text-title-md text-ink decoration-teal-soft decoration-2 underline-offset-4 hover:underline">
          {issue.title}
        </Link>
        <span className="block text-label-sm text-teal">{nepali ? issue.category_details.name_ne : issue.category_details.name_en}</span>
      </td>
      <td className={`${cell} text-body-md text-body`}>
        {t('issue.place', { municipality: nepali ? ward.municipality_name_ne : ward.municipality_name, ward: formatNumber(ward.ward_number, language) })}
      </td>
      <td className={`${cell} text-body-md text-body md:whitespace-nowrap`}>
        <time dateTime={issue.created_at}>{formatDate(issue.created_at, { calendar, language })}</time>
      </td>
      <td className={`${cell} pt-gutter-sm md:text-right`}>
        <StatusBadge status={issue.status} />
      </td>
    </tr>
  )
}

/** The latest public reports as a public register, which residents can narrow to one district. */
export function RecentReportsSection() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const [filter, setFilter] = useState<Filter>('all')
  const districts = useAsync((signal) => listDistricts(signal))
  const districtList = districts.status === 'success' ? districts.data.results : undefined
  const selected = VALLEY_DISTRICTS.find((district) => district.key === filter)
  const selectedId = selected ? districtId(districtList, selected.name) : undefined
  // Wait for the district ids before loading a filtered list.
  const waiting = filter !== 'all' && selectedId === undefined && districts.status === 'loading'
  const issues = useAsync(
    (signal) => (waiting ? new Promise<never>(() => {}) : listIssues(selectedId ? { district: selectedId } : {}, signal)),
    [filter, selectedId, waiting],
  )
  const browseLink = selectedId ? `/issues?district=${selectedId}` : '/issues'
  const filters: Filter[] = ['all', ...VALLEY_DISTRICTS.map((district) => district.key)]
  const filterName = (value: Filter) => (value === 'all' ? t('home.recent.all') : t(`districts.${value}`))

  return (
    <Section
      id="recent-reports"
      tone="surface"
      heading={t('home.recent.heading')}
      description={t('home.recent.description')}
    >
      {/* The district tabs and the register form one card. Selection is marked
          with the same teal underline as the current page in the navigation.
          On phones the labels and gaps are smaller, and "All districts" is
          shortened to "All", so all four fit without scrolling. */}
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <div role="group" aria-label={t('home.recent.filterLabel')} className="flex gap-gutter-md overflow-x-auto border-b border-line px-gutter-md sm:gap-gutter-lg">
          {filters.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              // Screen readers always hear the full name, also when "All" is shown.
              aria-label={value === 'all' ? t('home.recent.all') : undefined}
              className={`-mb-px min-h-12 shrink-0 border-b-2 text-label-sm font-semibold whitespace-nowrap sm:text-label-lg transition-colors duration-150 ${
                filter === value ? 'border-teal text-teal' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {value === 'all' ? (
                <>
                  <span className="sm:hidden">{t('home.recent.allShort')}</span>
                  <span className="max-sm:hidden">{t('home.recent.all')}</span>
                </>
              ) : (
                filterName(value)
              )}
            </button>
          ))}
        </div>

        <div aria-live="polite" aria-busy={issues.status === 'loading'}>
          {issues.status === 'loading' && (
            <div className="flex flex-col gap-gutter-sm p-gutter-md">
              {Array.from({ length: RECENT_COUNT }, (_, index) => (
                <div key={index} className="h-12 animate-pulse rounded-sm bg-subtle motion-reduce:animate-none" />
              ))}
            </div>
          )}
          {issues.status === 'error' && <ErrorMessage size="md" className="p-gutter-lg">{t('home.recent.error')}</ErrorMessage>}
          {issues.status === 'success' && issues.data.results.length === 0 && (
            <p className="px-gutter-lg py-gutter-xl text-body-md text-muted">
              {filter === 'all' ? t('home.recent.empty') : t('home.recent.emptyDistrict', { district: filterName(filter) })}{' '}
              <Link to="/report" className={textLinkClass}>{t('home.recent.emptyAction')}</Link>
            </p>
          )}
          {issues.status === 'success' && issues.data.results.length > 0 && (
            <>
              <table className="w-full border-collapse text-left max-md:block max-md:px-gutter-md">
                <caption className="sr-only">{t('home.recent.caption')}</caption>
                <thead className="max-md:sr-only">
                  <tr className="border-b border-line bg-paper text-label-sm text-muted">
                    <th scope="col" className="w-32 px-gutter-md py-gutter-sm font-semibold">{t('home.recent.columns.number')}</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-semibold">{t('home.recent.columns.issue')}</th>
                    <th scope="col" className="w-[28%] px-gutter-md py-gutter-sm font-semibold">{t('home.recent.columns.place')}</th>
                    <th scope="col" className="w-40 px-gutter-md py-gutter-sm font-semibold">{t('home.recent.columns.reported')}</th>
                    <th scope="col" className="w-36 px-gutter-md py-gutter-sm text-right font-semibold">{t('home.recent.columns.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {issues.data.results.slice(0, RECENT_COUNT).map((issue) => (
                    <RegisterRow key={issue.id} issue={issue} />
                  ))}
                </tbody>
              </table>
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-line bg-paper px-gutter-md py-gutter-md">
                <p className="text-label-sm text-muted">
                  {t('home.recent.showing', {
                    count: Math.min(issues.data.results.length, RECENT_COUNT),
                    number: formatNumber(Math.min(issues.data.results.length, RECENT_COUNT), language),
                  })}
                </p>
                <Link to={browseLink} className={textLinkClass}>
                  {t('home.recent.viewAll')}
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </Section>
  )
}
