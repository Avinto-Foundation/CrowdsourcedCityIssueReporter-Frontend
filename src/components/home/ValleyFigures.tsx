import { useTranslation } from 'react-i18next'

import { formatNumber } from '../../lib/dates'
import { countIssues, countIssuesInStatuses, countMunicipalities } from '../../lib/issues'
import { usePreferences } from '../../lib/preferences'
import { useAsync } from '../../lib/useAsync'
import { ErrorMessage } from '../forms/ErrorMessage'

interface Figures {
  total: number
  inProgress: number
  resolved: number
  municipalities: number
}

/** Load the valley-wide figures from the public issue list and geography endpoints. */
async function loadFigures(signal: AbortSignal): Promise<Figures> {
  const [total, inProgress, resolved, municipalities] = await Promise.all([
    countIssues({}, signal),
    countIssuesInStatuses(['Assigned', 'In Progress'], signal),
    countIssuesInStatuses(['Resolved', 'Closed'], signal),
    countMunicipalities(signal),
  ])
  return { total, inProgress, resolved, municipalities }
}

// Being worked on and resolved carry the status colours (a lighter green, for the dark photo).
const FIGURES: { key: keyof Figures; label: string; dot?: string }[] = [
  { key: 'total', label: 'home.figures.total' },
  { key: 'inProgress', label: 'home.figures.inProgress', dot: 'bg-marigold' },
  { key: 'resolved', label: 'home.figures.resolved', dot: 'bg-leaf-light' },
  { key: 'municipalities', label: 'home.figures.municipalities' },
]

/** A row of live counts along the bottom of the hero photo: reports, work in progress, resolved, municipalities. */
export function ValleyFigures() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const figures = useAsync(loadFigures)

  return (
    <div aria-busy={figures.status === 'loading'}>
      <h2 className="sr-only">{t('home.figures.heading')}</h2>
      <dl className="grid grid-cols-2 border-t border-white/20 lg:grid-cols-4">
        {FIGURES.map(({ key, label, dot }, index) => (
          <div
            key={key}
            className={`flex flex-col gap-1 py-gutter-lg ${index % 2 === 1 ? 'border-l border-white/20 pl-gutter-lg' : ''} ${index === 2 ? 'lg:border-l lg:border-white/20 lg:pl-gutter-lg' : ''} ${index >= 2 ? 'max-lg:border-t max-lg:border-white/20' : ''}`}
          >
            <dt className="order-2 flex items-center gap-gutter-sm text-label-sm text-white/80">
              {dot && <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />}
              {t(label)}
            </dt>
            <dd className="order-1 font-serif text-[34px] leading-[44px] font-extrabold text-white">
              {figures.status === 'success' ? formatNumber(figures.data[key], language) : '–'}
            </dd>
          </div>
        ))}
      </dl>
      {figures.status === 'error' && <ErrorMessage tone="inverse" className="pb-gutter-md">{t('home.figures.unavailable')}</ErrorMessage>}
    </div>
  )
}
