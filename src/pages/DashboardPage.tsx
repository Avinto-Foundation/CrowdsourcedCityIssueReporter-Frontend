import type { TFunction } from 'i18next'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'

import { ErrorMessage } from '../components/forms/ErrorMessage'
import { SelectField } from '../components/forms/SelectField'
import { TextField } from '../components/forms/TextField'
import { StatusBadge } from '../components/issues/StatusBadge'
import { BarChart } from '../components/staff/BarChart'
import { PriorityBadge } from '../components/staff/PriorityBadge'
import { buttonClass, textLinkClass } from '../components/ui/buttonStyles'
import { DASHBOARD_PERIODS, getDashboard, listAllMunicipalities, type Dashboard, type DashboardPeriod, type DashboardQuery } from '../lib/admin'
import { formatNumber, nepalToday, type Language } from '../lib/dates'
import { REGISTER_DIGITS } from '../lib/issues'
import { usePreferences } from '../lib/preferences'
import { useSession } from '../lib/session'
import { ISSUE_PRIORITIES } from '../lib/staff'
import { ISSUE_STATUSES, type Municipality } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function readQuery(params: URLSearchParams): DashboardQuery {
  const period = params.get('period') as DashboardPeriod
  const start = params.get('from') ?? ''
  const end = params.get('to') ?? ''
  if (period === 'custom' && DATE_PATTERN.test(start) && DATE_PATTERN.test(end) && start <= end) {
    return { period, start_date: start, end_date: end }
  }
  return { period: DASHBOARD_PERIODS.includes(period) && period !== 'custom' ? period : 'all' }
}

/** A length of time in hours, or in days once it passes a day. */
function formatDuration(hours: number | null, language: Language, t: TFunction): string {
  if (hours === null) return t('dashboard.noTime')
  if (hours < 24) {
    const value = Math.round(hours * 10) / 10
    return t('dashboard.hours', { count: value, number: formatNumber(value, language) })
  }
  const days = Math.round((hours / 24) * 10) / 10
  return t('dashboard.days', { count: days, number: formatNumber(days, language) })
}

/** Figures and charts for the reports the user looks after. */
export function DashboardPage() {
  const { t } = useTranslation()
  const { user } = useSession()
  const [params, setParams] = useSearchParams()
  const query = readQuery(params)
  const dashboard = useAsync((signal) => getDashboard(query, signal), [query])
  // Only needed to show municipality names in Nepali; the figures do not wait for it.
  const municipalities = useAsync((signal) => listAllMunicipalities(signal), [])

  let description = t('dashboard.descriptionMunicipality')
  if (user?.role === 'District Admin') description = t('dashboard.descriptionDistrict')
  else if (user?.role === 'Superadmin') description = t('dashboard.descriptionAll')

  return (
    <div className="mx-(--page-mx) flex max-w-7xl flex-col gap-gutter-lg px-gutter-md py-(--page-pad-y) sm:px-page-margin">
      <div className="flex flex-col gap-gutter-md lg:flex-row lg:items-end lg:justify-between">
        <div className="flex max-w-2xl flex-col gap-gutter-sm">
          <h1 className="text-headline-lg text-balance text-teal">{t('dashboard.title')}</h1>
          <p className="text-body-md text-pretty text-muted">{description}</p>
        </div>
        <PeriodFilter
          key={params.toString()}
          query={query}
          requestedCustom={params.get('period') === 'custom'}
          onApply={(next) => setParams(next, { replace: true })}
        />
      </div>

      <div aria-live="polite" aria-busy={dashboard.status === 'loading'} className="flex flex-col gap-gutter-lg">
        {dashboard.status === 'loading' && <p className="text-body-md text-muted">{t('dashboard.loading')}</p>}
        {dashboard.status === 'error' && <ErrorMessage size="md">{t('dashboard.error')}</ErrorMessage>}
        {dashboard.status === 'success' && (
          <DashboardFigures data={dashboard.data} municipalities={municipalities.status === 'success' ? municipalities.data : []} />
        )}
      </div>
    </div>
  )
}

function PeriodFilter({ query, requestedCustom, onApply }: {
  query: DashboardQuery
  /** The address asked for custom dates that were missing or invalid. */
  requestedCustom: boolean
  onApply: (params: URLSearchParams) => void
}) {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<DashboardPeriod>(requestedCustom ? 'custom' : query.period)
  const [start, setStart] = useState(query.start_date ?? '')
  const [end, setEnd] = useState(query.end_date ?? '')
  const [error, setError] = useState<string | null>(null)
  const today = nepalToday()

  function apply(next: DashboardPeriod) {
    onApply(new URLSearchParams(next === 'all' ? {} : { period: next }))
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!DATE_PATTERN.test(start) || !DATE_PATTERN.test(end)) {
      setError(t('dashboard.datesRequired'))
      return
    }
    if (start > end) {
      setError(t('dashboard.datesOrder'))
      return
    }
    onApply(new URLSearchParams({ period: 'custom', from: start, to: end }))
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-label={t('dashboard.periodLabel')}
      className="flex flex-col gap-gutter-md sm:flex-row sm:flex-wrap sm:items-start lg:justify-end"
    >
      <div className="sm:w-48">
        <SelectField
          label={t('dashboard.period')}
          name="period"
          value={period}
          onChange={(event) => {
            const next = event.target.value as DashboardPeriod
            setPeriod(next)
            setError(null)
            if (next !== 'custom') apply(next)
          }}
        >
          {DASHBOARD_PERIODS.map((option) => (
            <option key={option} value={option}>{t(`dashboard.periods.${option}`)}</option>
          ))}
        </SelectField>
      </div>
      {period === 'custom' && (
        <>
          <div className="sm:w-44">
            <TextField label={t('dashboard.from')} name="from" type="date" max={today} value={start} hint={t('dashboard.adHint')} onChange={(event) => { setStart(event.target.value); setError(null) }} />
          </div>
          <div className="sm:w-44">
            <TextField label={t('dashboard.to')} name="to" type="date" max={today} value={end} onChange={(event) => { setEnd(event.target.value); setError(null) }} />
          </div>
          <div className="flex flex-col gap-1.5 sm:pt-7">
            <button type="submit" className={buttonClass('secondary')}>{t('dashboard.show')}</button>
          </div>
          {error && <div className="w-full lg:text-right"><ErrorMessage size="md">{error}</ErrorMessage></div>}
        </>
      )}
    </form>
  )
}

function StatTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-line bg-surface p-gutter-md">
      <dt className="text-label-sm text-muted">{label}</dt>
      <dd className="text-headline-lg text-ink">{value}</dd>
      {note && <dd className="text-label-sm text-muted">{note}</dd>}
    </div>
  )
}

function Panel({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-gutter-md rounded-lg border border-line bg-surface p-gutter-md sm:p-gutter-lg">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-title-lg text-ink">{title}</h2>
        {description && <p className="text-label-sm text-muted">{description}</p>}
      </div>
      {children}
    </section>
  )
}

function DashboardFigures({ data, municipalities }: { data: Dashboard; municipalities: Municipality[] }) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const nepali = language === 'ne'
  const number = (value: number) => formatNumber(value, language)
  const { resolution, feedback } = data

  // The dashboard names places in English; find the Nepali names when they are known.
  const municipalityName = (name: string) => (nepali && municipalities.find((item) => item.municipality_name === name)?.municipality_name_ne) || name
  const districtName = (name: string) => (nepali && municipalities.find((item) => item.district_name === name)?.district_name_ne) || name
  const openNote = (count: number) => t('dashboard.openCount', { count, number: number(count) })

  if (data.total_issues === 0) {
    return <p className="rounded-lg border border-line bg-surface px-gutter-lg py-gutter-xl text-body-md text-muted">{t('dashboard.empty')}</p>
  }

  return (
    <>
      <dl className="grid grid-cols-2 gap-gutter-md md:grid-cols-3 xl:grid-cols-5">
        <StatTile label={t('dashboard.total')} value={number(data.total_issues)} />
        <StatTile label={t('dashboard.open')} value={number(resolution.open_issues)} note={t('dashboard.openOld', { week: number(resolution.open_over_7_days), month: number(resolution.open_over_30_days) })} />
        <StatTile
          label={t('dashboard.resolved')}
          value={number(resolution.resolved_issues)}
          note={resolution.resolution_rate === null ? undefined : t('dashboard.rate', { rate: number(resolution.resolution_rate) })}
        />
        <StatTile
          label={t('dashboard.averageTime')}
          value={formatDuration(resolution.average_resolution_hours, language, t)}
          note={resolution.timed_resolutions > 0
            ? t('dashboard.timeRange', { fastest: formatDuration(resolution.fastest_resolution_hours, language, t), slowest: formatDuration(resolution.slowest_resolution_hours, language, t) })
            : undefined}
        />
        <StatTile
          label={t('dashboard.averageRating')}
          value={feedback.average_rating === null ? t('dashboard.noTime') : t('dashboard.ratingValue', { rating: formatNumber(Math.round(feedback.average_rating * 10) / 10, language) })}
          note={feedback.total_feedback === 0 ? t('dashboard.noFeedback') : t('dashboard.feedbackNote', { count: feedback.total_feedback, number: number(feedback.total_feedback), rated: number(feedback.rated_feedback) })}
        />
      </dl>

      <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
        <Panel id="chart-status" title={t('dashboard.byStatus')}>
          <BarChart
            caption={t('dashboard.byStatus')}
            labelHeading={t('issues.status')}
            valueHeading={t('dashboard.reportsHeading')}
            data={ISSUE_STATUSES.map((status) => ({ key: status, label: t(`status.${status}`), value: data.status_counts[status] ?? 0, display: number(data.status_counts[status] ?? 0) }))}
          />
        </Panel>
        <Panel id="chart-priority" title={t('dashboard.byPriority')}>
          <BarChart
            caption={t('dashboard.byPriority')}
            labelHeading={t('staff.priority')}
            valueHeading={t('dashboard.reportsHeading')}
            data={ISSUE_PRIORITIES.map((priority) => ({ key: priority, label: t(`staff.priorities.${priority}`), value: data.priority_counts[priority] ?? 0, display: number(data.priority_counts[priority] ?? 0) }))}
          />
        </Panel>
        <Panel id="chart-category" title={t('dashboard.byCategory')}>
          <BarChart
            caption={t('dashboard.byCategory')}
            labelHeading={t('dashboard.category')}
            valueHeading={t('dashboard.reportsHeading')}
            data={[...resolution.by_category]
              .sort((a, b) => b.total_issues - a.total_issues)
              .map((row) => ({ key: row.id, label: nepali ? row.category__category_name_ne : row.category__category_name_en, value: row.total_issues, display: number(row.total_issues) }))}
          />
        </Panel>
        <Panel id="chart-municipality" title={t('dashboard.mostAffectedMunicipalities')} description={t('dashboard.mostAffectedNote')}>
          <BarChart
            caption={t('dashboard.mostAffectedMunicipalities')}
            labelHeading={t('dashboard.municipality')}
            valueHeading={t('dashboard.reportsHeading')}
            data={data.most_affected_areas.municipalities.map((row) => ({
              key: row.municipality_id,
              label: municipalityName(row.municipality_name),
              note: openNote(row.open_issues),
              value: row.total_issues,
              display: number(row.total_issues),
            }))}
          />
        </Panel>
        <Panel id="chart-ward" title={t('dashboard.mostAffectedWards')} description={t('dashboard.mostAffectedNote')}>
          <BarChart
            caption={t('dashboard.mostAffectedWards')}
            labelHeading={t('dashboard.ward')}
            valueHeading={t('dashboard.reportsHeading')}
            data={data.most_affected_areas.wards.map((row) => ({
              key: row.ward_id,
              label: t('issue.place', { municipality: municipalityName(row.municipality_name), ward: number(row.ward_number) }),
              note: `${districtName(row.district_name)} · ${openNote(row.open_issues)}`,
              value: row.total_issues,
              display: number(row.total_issues),
            }))}
          />
        </Panel>
        <Panel id="longest-waiting" title={t('dashboard.longestWaiting')} description={t('dashboard.longestWaitingNote')}>
          {resolution.longest_waiting.length === 0
            ? <p className="text-body-md text-muted">{t('dashboard.nothingWaiting')}</p>
            : (
              <ul className="flex flex-col divide-y divide-line">
                {resolution.longest_waiting.map((issue) => (
                  <li key={issue.id} className="flex flex-col gap-1 py-gutter-sm sm:flex-row sm:items-center sm:justify-between sm:gap-gutter-md">
                    <span className="flex flex-col gap-1">
                      <Link to={`/staff/issues/${issue.id}`} className={textLinkClass}>
                        <span className="text-muted tabular-nums">{t('issue.number', { number: formatNumber(issue.id, language, REGISTER_DIGITS) })}</span> {issue.title}
                      </Link>
                      <span className="flex flex-wrap gap-gutter-sm">
                        <StatusBadge status={issue.status} />
                        <PriorityBadge priority={issue.priority} />
                      </span>
                    </span>
                    <span className="text-label-sm text-muted tabular-nums">{t('dashboard.daysOpen', { count: issue.days_open, number: number(issue.days_open) })}</span>
                  </li>
                ))}
              </ul>
            )}
        </Panel>
      </div>

      <Panel id="resolution-category" title={t('dashboard.resolutionByCategory')}>
        <ResolutionTable
          caption={t('dashboard.resolutionByCategory')}
          nameHeading={t('dashboard.category')}
          rows={resolution.by_category.map((row) => ({ ...row, name: nepali ? row.category__category_name_ne : row.category__category_name_en }))}
        />
      </Panel>
      <Panel id="resolution-municipality" title={t('dashboard.resolutionByMunicipality')}>
        <ResolutionTable
          caption={t('dashboard.resolutionByMunicipality')}
          nameHeading={t('dashboard.municipality')}
          rows={resolution.by_municipality.map((row) => ({ ...row, name: municipalityName(row.ward__municipality__municipality_name) }))}
        />
      </Panel>

    </>
  )
}

function ResolutionTable({ caption, nameHeading, rows }: {
  caption: string
  nameHeading: string
  rows: { id: number; name: string; total_issues: number; resolved_issues: number; resolution_rate: number; average_resolution_hours: number | null }[]
}) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const number = (value: number) => formatNumber(value, language)
  const cell = 'px-gutter-sm py-2 text-body-sm tabular-nums'

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line-strong text-label-sm text-muted">
            <th scope="col" className="px-gutter-sm py-2 font-semibold">{nameHeading}</th>
            <th scope="col" className="px-gutter-sm py-2 text-right font-semibold">{t('dashboard.reportsHeading')}</th>
            <th scope="col" className="px-gutter-sm py-2 text-right font-semibold">{t('dashboard.resolvedHeading')}</th>
            <th scope="col" className="px-gutter-sm py-2 text-right font-semibold">{t('dashboard.rateHeading')}</th>
            <th scope="col" className="px-gutter-sm py-2 text-right font-semibold">{t('dashboard.timeHeading')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-line last:border-b-0">
              <th scope="row" className="px-gutter-sm py-2 text-body-sm font-normal text-ink">{row.name}</th>
              <td className={`${cell} text-right`}>{number(row.total_issues)}</td>
              <td className={`${cell} text-right`}>{number(row.resolved_issues)}</td>
              <td className={`${cell} text-right`}>{t('dashboard.rate', { rate: number(row.resolution_rate) })}</td>
              <td className={`${cell} text-right`}>{formatDuration(row.average_resolution_hours, language, t)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
