import { Building2, CircleCheck, ClipboardList, HardHat, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { formatNumber } from '../../lib/dates'
import { countIssues, countIssuesInStatuses, countMunicipalities } from '../../lib/issues'
import { usePreferences } from '../../lib/preferences'
import { useAsync } from '../../lib/useAsync'

interface ValleyStats {
  total: number
  resolved: number
  inProgress: number
  municipalities: number
}

/** Load the homepage figures from the public issue list and geography endpoints. */
async function loadStats(signal: AbortSignal): Promise<ValleyStats> {
  const [total, resolved, inProgress, municipalities] = await Promise.all([
    countIssues({}, signal),
    countIssuesInStatuses(['Resolved', 'Closed'], signal),
    countIssuesInStatuses(['Assigned', 'In Progress'], signal),
    countMunicipalities(signal),
  ])

  return { total, resolved, inProgress, municipalities }
}

interface StatCardProps {
  label: string
  value: string
  note: string
  icon: LucideIcon
  iconClass: string
  noteClass?: string
}

function StatCard({ label, value, note, icon: Icon, iconClass, noteClass = 'text-warm-taupe' }: StatCardProps) {
  return (
    <div className="flex h-full flex-col justify-between gap-gutter-md rounded-md border border-neutral-border bg-white p-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-sm">
        <dt className="text-label-lg text-warm-taupe">{label}</dt>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-base border border-neutral-border ${iconClass}`}>
          <Icon size={20} aria-hidden="true" />
        </span>
      </div>
      <dd className="text-display-lg-mobile text-main-text tabular-nums">{value}</dd>
      <dd className={`text-label-sm ${noteClass}`}>{note}</dd>
    </div>
  )
}

/** Live counts of reported, resolved and in-progress issues. */
export function StatsSection() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const stats = useAsync(loadStats)
  const show = (pick: (data: ValleyStats) => number) => (stats.status === 'success' ? formatNumber(pick(stats.data), language) : '—')

  return (
    <section aria-labelledby="stats-heading" aria-busy={stats.status === 'loading'} className="border-b border-neutral-border bg-neutral-subtle py-10 sm:py-12">
      <div className="mx-auto max-w-7xl px-gutter-md sm:px-page-margin">
        <div className="mb-gutter-lg">
          <h2 id="stats-heading" className="text-title-lg text-main-text">{t('home.stats.heading')}</h2>
          <p className="text-body-md text-warm-taupe">{t('home.stats.description')}</p>
        </div>

        {stats.status === 'error' && (
          <p className="mb-gutter-md text-body-md text-terracotta-deep">{t('home.stats.unavailable')}</p>
        )}

        <dl className="grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 lg:grid-cols-4 lg:gap-gutter-lg">
          <StatCard label={t('home.stats.total')} value={show((s) => s.total)} note={t('home.stats.totalNote')} icon={ClipboardList} iconClass="bg-warm-ivory text-main-text" />
          <StatCard label={t('home.stats.resolved')} value={show((s) => s.resolved)} note={t('home.stats.resolvedNote')} icon={CircleCheck} iconClass="bg-sage-tint text-sage-deep" noteClass="text-sage-deep" />
          <StatCard label={t('home.stats.inProgress')} value={show((s) => s.inProgress)} note={t('home.stats.inProgressNote')} icon={HardHat} iconClass="bg-terracotta-tint text-terracotta-deep" />
          <StatCard label={t('home.stats.municipalities')} value={show((s) => s.municipalities)} note={t('home.stats.municipalitiesNote')} icon={Building2} iconClass="bg-warm-ivory text-main-text" />
        </dl>
      </div>
    </section>
  )
}
