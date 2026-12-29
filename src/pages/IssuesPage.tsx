import { useEffect, useRef, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'

import { ErrorMessage } from '../components/forms/ErrorMessage'
import { SelectField } from '../components/forms/SelectField'
import { inputClass } from '../components/forms/TextField'
import { IssueCard } from '../components/issues/IssueCard'
import { buttonClass, textLinkClass } from '../components/ui/buttonStyles'
import { ApiError } from '../lib/api'
import { formatNumber } from '../lib/dates'
import {
  ISSUE_SORTS,
  ISSUES_PAGE_SIZE,
  listCategories,
  listDistricts,
  listIssues,
  listMunicipalities,
  listWards,
  type IssueListFilters,
  type IssueSort,
} from '../lib/issues'
import { usePreferences } from '../lib/preferences'
import { ISSUE_STATUSES, type IssueStatus } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const never = () => new Promise<never>(() => {})

/** Filters kept in the address bar, so a filtered list can be bookmarked or shared. */
const FILTER_KEYS = ['search', 'status', 'category', 'district', 'municipality', 'ward', 'sort'] as const

type FilterKey = (typeof FILTER_KEYS)[number]

/** A positive whole number from the address bar, or undefined. */
function idParam(value: string | null): number | undefined {
  return value && /^[1-9]\d*$/.test(value) ? Number(value) : undefined
}

/** Read the list filters from the address bar, ignoring values the backend would reject. */
function readFilters(params: URLSearchParams): IssueListFilters & { page: number; sort: IssueSort } {
  const status = params.get('status')
  const sort = params.get('sort')

  return {
    page: idParam(params.get('page')) ?? 1,
    search: params.get('search')?.trim() || undefined,
    status: ISSUE_STATUSES.includes(status as IssueStatus) ? (status as IssueStatus) : undefined,
    category: idParam(params.get('category')),
    district: idParam(params.get('district')),
    municipality: idParam(params.get('municipality')),
    ward: idParam(params.get('ward')),
    sort: ISSUE_SORTS.includes(sort as IssueSort) ? (sort as IssueSort) : 'newest',
  }
}

/** Is this error the backend saying the page number is past the end? */
function isMissingPage(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}

/** The public list of reports, with search, filters, sorting and pages. */
export function IssuesPage() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const nepali = language === 'ne'
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const { page, district, municipality } = filters
  const resultsHeading = useRef<HTMLHeadingElement>(null)
  const previousPage = useRef(page)

  const categories = useAsync((signal) => listCategories(signal))
  const districts = useAsync((signal) => listDistricts(signal))
  const municipalities = useAsync((signal) => (district ? listMunicipalities(district, signal) : never()), [district])
  const wards = useAsync((signal) => (municipality ? listWards(municipality, signal) : never()), [municipality])
  const optionsFailed = [categories, districts, municipalities, wards].some((list) => list.status === 'error')

  // The backend's default order is newest first, so that sort is not sent.
  const query: IssueListFilters = { ...filters, sort: filters.sort === 'newest' ? undefined : filters.sort, page: page > 1 ? page : undefined }
  const issues = useAsync((signal) => listIssues(query, signal), [query])

  const filtered = FILTER_KEYS.some((key) => key !== 'sort' && params.get(key))
  const totalPages = issues.status === 'success' ? Math.max(1, Math.ceil(issues.data.count / ISSUES_PAGE_SIZE)) : 1

  // After moving to another page, bring the top of the results into view.
  useEffect(() => {
    if (previousPage.current === page) return
    previousPage.current = page
    resultsHeading.current?.scrollIntoView({ block: 'start' })
    resultsHeading.current?.focus({ preventScroll: true })
  }, [page])

  /** Change some filters and go back to the first page. */
  function update(changes: Partial<Record<FilterKey, string>>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    next.delete('page')
    setParams(next)
  }

  function pageLink(number: number): string {
    const next = new URLSearchParams(params)
    if (number > 1) next.set('page', String(number))
    else next.delete('page')
    const search = next.toString()
    return search ? `/issues?${search}` : '/issues'
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = new FormData(event.currentTarget).get('search')
    update({ search: typeof value === 'string' ? value.trim() : '' })
  }

  const loadingOr = (ready: boolean, loading: boolean, label: string, waitingFor: string) => {
    if (!ready) return waitingFor
    return loading ? t('home.finder.loading') : label
  }

  return (
    <div className="mx-(--page-mx) flex max-w-7xl flex-col gap-gutter-xl px-gutter-md py-(--page-pad-y) sm:px-page-margin">
      <div className="flex max-w-2xl flex-col gap-gutter-sm">
        <h1 className="text-headline-lg text-balance text-teal">{t('issues.title')}</h1>
        <p className="text-body-md text-pretty text-muted">{t('issues.description')}</p>
      </div>

      <section aria-label={t('issues.filtersLabel')} className="flex flex-col gap-gutter-md rounded-lg border border-line bg-surface p-gutter-md sm:p-gutter-lg">
        {/* Remounted when the search in the address bar changes, for example after "Clear filters". */}
        <form key={filters.search ?? ''} role="search" onSubmit={handleSearch} className="flex flex-col gap-1.5">
          <label htmlFor="issue-search" className="text-label-lg text-ink">{t('issues.search')}</label>
          <div className="flex flex-col gap-gutter-sm sm:flex-row">
            <input
              id="issue-search"
              name="search"
              type="search"
              defaultValue={filters.search ?? ''}
              aria-describedby="issue-search-hint"
              className={`${inputClass} border-line-strong`}
            />
            <button type="submit" className={`${buttonClass()} shrink-0 sm:min-w-32`}>{t('issues.searchButton')}</button>
          </div>
          <p id="issue-search-hint" className="text-label-sm text-muted">{t('issues.searchHint')}</p>
        </form>

        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-3">
          <SelectField
            label={t('home.finder.district')}
            name="district"
            value={district ? String(district) : ''}
            onChange={(event) => update({ district: event.target.value, municipality: '', ward: '' })}
          >
            <option value="">{districts.status === 'loading' ? t('home.finder.loading') : t('home.recent.all')}</option>
            {districts.status === 'success' &&
              districts.data.results.map((item) => (
                <option key={item.id} value={item.id}>{nepali ? item.district_name_ne : item.district_name}</option>
              ))}
          </SelectField>

          <SelectField
            label={t('home.finder.municipality')}
            name="municipality"
            value={municipality ? String(municipality) : ''}
            disabled={!district}
            onChange={(event) => update({ municipality: event.target.value, ward: '' })}
          >
            <option value="">
              {loadingOr(Boolean(district), municipalities.status === 'loading', t('issues.anyMunicipality'), t('home.finder.districtFirst'))}
            </option>
            {district && municipalities.status === 'success' &&
              municipalities.data.map((item) => (
                <option key={item.id} value={item.id}>{nepali ? item.municipality_name_ne : item.municipality_name}</option>
              ))}
          </SelectField>

          <SelectField
            label={t('home.finder.ward')}
            name="ward"
            value={filters.ward ? String(filters.ward) : ''}
            disabled={!municipality}
            onChange={(event) => update({ ward: event.target.value })}
          >
            <option value="">
              {loadingOr(Boolean(municipality), wards.status === 'loading', t('issues.anyWard'), t('home.finder.municipalityFirst'))}
            </option>
            {municipality && wards.status === 'success' &&
              wards.data.map((item) => (
                <option key={item.id} value={item.id}>{t('home.finder.wardOption', { number: formatNumber(item.ward_number, language) })}</option>
              ))}
          </SelectField>

          <SelectField
            label={t('issues.status')}
            name="status"
            value={filters.status ?? ''}
            onChange={(event) => update({ status: event.target.value })}
          >
            <option value="">{t('issues.anyStatus')}</option>
            {ISSUE_STATUSES.map((status) => (
              <option key={status} value={status}>{t(`status.${status}`)}</option>
            ))}
          </SelectField>

          <SelectField
            label={t('issues.category')}
            name="category"
            value={filters.category ? String(filters.category) : ''}
            onChange={(event) => update({ category: event.target.value })}
          >
            <option value="">{categories.status === 'loading' ? t('home.finder.loading') : t('issues.anyCategory')}</option>
            {categories.status === 'success' &&
              categories.data.results.map((item) => (
                <option key={item.id} value={item.id}>{nepali ? item.category_name_ne : item.category_name_en}</option>
              ))}
          </SelectField>

          <SelectField
            label={t('issues.sort')}
            name="sort"
            value={filters.sort}
            onChange={(event) => update({ sort: event.target.value === 'newest' ? '' : event.target.value })}
          >
            {ISSUE_SORTS.map((sort) => (
              <option key={sort} value={sort}>{t(`issues.sorts.${sort}`)}</option>
            ))}
          </SelectField>
        </div>

        {optionsFailed && <ErrorMessage role="alert">{t('issues.filtersUnavailable')}</ErrorMessage>}
      </section>

      <section aria-labelledby="results-heading" aria-busy={issues.status === 'loading'} className="flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
          <h2 id="results-heading" ref={resultsHeading} tabIndex={-1} aria-live="polite" className="scroll-mt-24 text-title-lg text-ink focus:outline-none">
            {issues.status === 'success'
              ? t('issues.count', { count: issues.data.count, number: formatNumber(issues.data.count, language) })
              : <span className="sr-only">{t('home.finder.loading')}</span>}
          </h2>
          {filtered && (
            <Link to="/issues" className={textLinkClass}>{t('issues.clear')}</Link>
          )}
        </div>

        {issues.status === 'loading' && (
          <ul className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <li key={index} className="h-80 animate-pulse rounded-lg bg-subtle motion-reduce:animate-none" />
            ))}
          </ul>
        )}

        {issues.status === 'error' && isMissingPage(issues.error) && (
          <p className="text-body-md text-muted">
            {t('issues.noPage', { page: formatNumber(page, language) })}{' '}
            <Link to={pageLink(1)} className={textLinkClass}>{t('issues.firstPage')}</Link>
          </p>
        )}
        {issues.status === 'error' && !isMissingPage(issues.error) && (
          <ErrorMessage size="md">{t('issues.error')}</ErrorMessage>
        )}

        {issues.status === 'success' && issues.data.results.length === 0 && (
          <p className="rounded-lg border border-line bg-surface px-gutter-lg py-gutter-xl text-body-md text-muted">
            {filtered ? (
              <>
                {t('issues.noMatch')}{' '}
                <Link to="/issues" className={textLinkClass}>{t('issues.clear')}</Link>
              </>
            ) : (
              <>
                {t('home.recent.empty')}{' '}
                <Link to="/report" className={textLinkClass}>{t('home.recent.emptyAction')}</Link>
              </>
            )}
          </p>
        )}

        {issues.status === 'success' && issues.data.results.length > 0 && (
          <>
            <ul className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3">
              {issues.data.results.map((issue) => (
                <li key={issue.id}>
                  <IssueCard issue={issue} />
                </li>
              ))}
            </ul>

            {totalPages > 1 && (
              <nav aria-label={t('issues.pagination.label')} className="flex flex-wrap items-center justify-between gap-gutter-md border-t border-line pt-gutter-lg">
                {page > 1 ? (
                  <Link to={pageLink(page - 1)} className={buttonClass('secondary')}>{t('issues.pagination.previous')}</Link>
                ) : (
                  <span />
                )}
                <p className="text-label-lg text-muted tabular-nums">
                  {t('issues.pagination.page', { page: formatNumber(page, language), total: formatNumber(totalPages, language) })}
                </p>
                {page < totalPages ? (
                  <Link to={pageLink(page + 1)} className={buttonClass('secondary')}>{t('issues.pagination.next')}</Link>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  )
}
