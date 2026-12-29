import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'

import { ErrorMessage } from '../components/forms/ErrorMessage'
import { SelectField } from '../components/forms/SelectField'
import { IssueMap, type MapView } from '../components/map/IssueMap'
import { textLinkClass } from '../components/ui/buttonStyles'
import { formatNumber } from '../lib/dates'
import { listCategories, listDistricts } from '../lib/issues'
import { busiestAreas, DEFAULT_SPREAD, getHeatmap, groupByPlace, HEAT_GRADIENT, HEAT_SPREADS, listMapIssues, type MapFilters } from '../lib/map'
import { usePreferences } from '../lib/preferences'
import { ISSUE_STATUSES, type IssueStatus } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const FILTER_KEYS = ['district', 'category', 'status'] as const
// The legend's colour bar uses the heatmap's own colours. Object keys like "1"
// come first in JavaScript, so the stops are put back in order.
const HEAT_BAR = `linear-gradient(to right, ${Object.entries(HEAT_GRADIENT)
  .sort(([a], [b]) => Number(a) - Number(b))
  .map(([stop, colour]) => `${colour} ${Number(stop) * 100}%`)
  .join(', ')})`

function idParam(value: string | null): number | undefined {
  return value && /^[1-9]\d*$/.test(value) ? Number(value) : undefined
}

function readFilters(params: URLSearchParams): MapFilters {
  const status = params.get('status')
  return {
    district: idParam(params.get('district')),
    category: idParam(params.get('category')),
    status: ISSUE_STATUSES.includes(status as IssueStatus) ? (status as IssueStatus) : undefined,
  }
}

/** The public map of reports, as markers or as a heatmap, with filters kept in the address bar. */
export function MapPage() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const nepali = language === 'ne'
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const view: MapView = params.get('view') === 'heatmap' ? 'heatmap' : 'markers'

  const categories = useAsync((signal) => listCategories(signal))
  const districts = useAsync((signal) => listDistricts(signal))
  const [spread, setSpread] = useState(DEFAULT_SPREAD)
  const spreadId = useId()
  // The heatmap also loads the reports, to name the busiest areas.
  const data = useAsync(
    async (signal) => {
      if (view === 'markers') return { places: groupByPlace(await listMapIssues(filters, signal)), heatmap: null, issues: [] }
      const [heatmap, issues] = await Promise.all([getHeatmap(filters, signal), listMapIssues(filters, signal)])
      return { places: [], heatmap, issues }
    },
    [view, filters],
  )
  const busiest = data.status === 'success' && data.data.heatmap ? busiestAreas(data.data.heatmap, data.data.issues) : []

  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }

  const listParams = new URLSearchParams()
  for (const key of FILTER_KEYS) {
    const value = params.get(key)
    if (value) listParams.set(key, value)
  }
  const listLink = listParams.size ? `/issues?${listParams}` : '/issues'

  const number = (value: number) => formatNumber(value, language)
  let summary: string | null = null
  if (data.status === 'success') {
    if (view === 'markers') {
      const reports = data.data.places.reduce((total, place) => total + place.issues.length, 0)
      const places = data.data.places.length
      // Places only matter when some reports share one, as the numbered markers show.
      if (reports === 0) summary = t('map.none')
      else if (places === reports) summary = t('map.summaryOnMap', { reports: t('map.reports', { count: reports, number: number(reports) }) })
      else {
        summary = t('map.summaryShared', {
          reports: t('map.reports', { count: reports, number: number(reports) }),
          places: t('map.places', { count: places, number: number(places) }),
        })
      }
    } else if (data.data.heatmap) {
      const reports = data.data.heatmap.total_issues
      summary = reports === 0 ? t('map.none') : t('map.summaryOnMap', { reports: t('map.reports', { count: reports, number: number(reports) }) })
    }
  }

  const toggleClass = (active: boolean) =>
    `min-h-10 px-4 text-label-lg font-semibold transition-colors duration-150 ${active ? 'bg-teal text-white' : 'bg-surface text-teal hover:bg-teal-tint'}`

  return (
    <div className="mx-(--page-mx) flex max-w-7xl flex-col gap-gutter-lg px-gutter-md py-(--page-pad-y) sm:px-page-margin">
      <div className="flex max-w-2xl flex-col gap-gutter-sm">
        <h1 className="text-headline-lg text-balance text-teal">{t('map.title')}</h1>
        <p className="text-body-md text-pretty text-muted">{t('map.description')}</p>
      </div>

      <section aria-label={t('map.filtersLabel')} className="flex flex-col gap-gutter-md rounded-lg border border-line bg-surface p-gutter-md sm:p-gutter-lg lg:flex-row lg:items-end">
        <div className="grid flex-1 grid-cols-1 gap-gutter-md sm:grid-cols-3">
          <SelectField label={t('home.finder.district')} name="district" value={filters.district ? String(filters.district) : ''} onChange={(event) => update({ district: event.target.value })}>
            <option value="">{districts.status === 'loading' ? t('home.finder.loading') : t('home.recent.all')}</option>
            {districts.status === 'success' &&
              districts.data.results.map((item) => (
                <option key={item.id} value={item.id}>{nepali ? item.district_name_ne : item.district_name}</option>
              ))}
          </SelectField>
          <SelectField label={t('issues.category')} name="category" value={filters.category ? String(filters.category) : ''} onChange={(event) => update({ category: event.target.value })}>
            <option value="">{categories.status === 'loading' ? t('home.finder.loading') : t('issues.anyCategory')}</option>
            {categories.status === 'success' &&
              categories.data.results.map((item) => (
                <option key={item.id} value={item.id}>{nepali ? item.category_name_ne : item.category_name_en}</option>
              ))}
          </SelectField>
          <SelectField label={t('issues.status')} name="status" value={filters.status ?? ''} onChange={(event) => update({ status: event.target.value })}>
            <option value="">{t('issues.anyStatus')}</option>
            {ISSUE_STATUSES.map((status) => (
              <option key={status} value={status}>{t(`status.${status}`)}</option>
            ))}
          </SelectField>
        </div>
        <div role="group" aria-label={t('map.viewLabel')} className="inline-flex self-start overflow-hidden rounded-sm border border-teal/40 lg:self-auto">
          <button type="button" aria-pressed={view === 'markers'} onClick={() => update({ view: '' })} className={toggleClass(view === 'markers')}>
            {t('map.markers')}
          </button>
          <button type="button" aria-pressed={view === 'heatmap'} onClick={() => update({ view: 'heatmap' })} className={`border-l border-teal/40 ${toggleClass(view === 'heatmap')}`}>
            {t('map.heatmap')}
          </button>
        </div>
      </section>

      {(categories.status === 'error' || districts.status === 'error') && <ErrorMessage size="md">{t('issues.filtersUnavailable')}</ErrorMessage>}

      <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-baseline sm:justify-between">
        <p role="status" className="text-title-md text-ink">
          {data.status === 'loading' && <span className="text-muted">{t('map.loading')}</span>}
          {summary}
        </p>
        <Link to={listLink} className={`text-label-lg ${textLinkClass}`}>{t('map.asList')}</Link>
      </div>
      {data.status === 'error' && <ErrorMessage size="md">{t('map.error')}</ErrorMessage>}

      <IssueMap view={view} places={data.status === 'success' ? data.data.places : []} heatmap={data.status === 'success' ? data.data.heatmap : null} spread={spread} />

      <div className="flex flex-col gap-gutter-sm text-label-sm text-muted sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        {view === 'markers' ? (
          <ul aria-label={t('map.legend')} className="flex flex-wrap gap-x-gutter-lg gap-y-gutter-xs">
            <li className="flex items-center gap-gutter-sm"><span aria-hidden="true" className="h-4 w-4 rounded-full border-2 border-white bg-brick shadow" />{t('map.legendOpen')}</li>
            <li className="flex items-center gap-gutter-sm"><span aria-hidden="true" className="h-4 w-4 rounded-full border-2 border-white bg-leaf shadow" />{t('map.legendDone')}</li>
            <li>{t('map.legendNumber')}</li>
          </ul>
        ) : (
          <div className="flex flex-wrap items-center gap-x-gutter-lg gap-y-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span>{t('map.legendFewer')}</span>
              <span aria-hidden="true" className="h-3 w-32 rounded-full" style={{ backgroundImage: HEAT_BAR }} />
              <span>{t('map.legendMore')}</span>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <label htmlFor={spreadId} className="font-semibold text-ink">{t('map.spread')}</label>
              <span aria-hidden="true">{t('map.spreadNarrow')}</span>
              <input
                id={spreadId}
                type="range"
                min={0}
                max={HEAT_SPREADS.length - 1}
                step={1}
                value={spread}
                aria-valuetext={t(`map.spreadSteps.${spread}`)}
                onChange={(event) => setSpread(Number(event.target.value))}
                className="w-28 accent-teal"
              />
              <span aria-hidden="true">{t('map.spreadWide')}</span>
            </div>
          </div>
        )}
        <p>{t('map.approximate')}</p>
      </div>

      {view === 'heatmap' && busiest.length > 0 && (
        <section aria-labelledby="busiest-areas" className="flex flex-col gap-gutter-sm">
          <div className="flex flex-col gap-1">
            <h2 id="busiest-areas" className="text-title-lg text-ink">{t('map.busiest.title')}</h2>
            <p className="text-body-md text-muted">{t('map.busiest.description')}</p>
          </div>
          <ol className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
            {busiest.map((area, index) => {
              const shown = area.issues.slice(0, 2)
              const more = area.count - shown.length
              return (
                <li key={`${area.latitude},${area.longitude}`} className="flex gap-gutter-md border-b border-line px-gutter-md py-gutter-sm last:border-b-0 sm:px-gutter-lg">
                  <span aria-hidden="true" className="w-6 shrink-0 text-title-md text-muted tabular-nums">{number(index + 1)}</span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="text-label-lg text-ink">{t('map.reports', { count: area.count, number: number(area.count) })}</p>
                    <p className="text-body-md text-body">
                      {shown.map((issue, position) => (
                        <span key={issue.id}>
                          {position > 0 && ', '}
                          <Link to={`/issues/${issue.id}`} className={textLinkClass}>{issue.title}</Link>
                        </span>
                      ))}
                      {more > 0 && <span className="text-muted">{shown.length > 0 ? ' ' : ''}{t('map.busiest.more', { count: more, number: number(more) })}</span>}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      )}
    </div>
  )
}
