import { Map } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { formatNumber } from '../../lib/dates'
import { countIssues, listDistricts } from '../../lib/issues'
import { usePreferences } from '../../lib/preferences'
import type { District } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { ValleyMapIllustration } from './ValleyMapIllustration'

/** Each Valley district with its number of public issues. */
async function loadDistrictCounts(signal: AbortSignal): Promise<{ district: District; count: number }[]> {
  const districts = await listDistricts(signal)

  return Promise.all(
    districts.results.map(async (district) => ({
      district,
      count: await countIssues({ district: district.id }, signal),
    })),
  )
}

/** Teaser for the interactive map, with issue counts per district. */
export function MapSection() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const districts = useAsync(loadDistrictCounts)

  return (
    <section id="valley-map" aria-labelledby="map-heading" className="border-y border-neutral-border bg-neutral-subtle py-12 sm:py-section">
      <div className="mx-auto max-w-7xl px-gutter-md sm:px-page-margin">
        <div className="grid grid-cols-1 items-center gap-gutter-xl rounded-lg border border-neutral-border bg-white p-gutter-lg sm:p-gutter-xl lg:grid-cols-12">
          <div className="flex flex-col gap-gutter-md lg:col-span-5">
            <h2 id="map-heading" className="text-headline-lg text-balance text-main-text">{t('home.map.heading')}</h2>
            <p className="text-body-md text-pretty text-warm-taupe">{t('home.map.description')}</p>

            {districts.status === 'success' && (
              <ul className="flex flex-col gap-gutter-sm py-gutter-xs">
                {districts.data.map(({ district, count }) => (
                  <li key={district.id} className="flex items-center justify-between rounded-base border border-neutral-border bg-warm-ivory px-gutter-md py-2.5">
                    <span className="text-title-md text-main-text">{language === 'ne' ? district.district_name_ne : district.district_name}</span>
                    <span className="text-label-sm text-warm-taupe tabular-nums">
                      {t('home.map.issueCount', { count, formatted: formatNumber(count, language) })}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="pt-gutter-xs">
              <Link to="/map" className="inline-flex items-center justify-center gap-gutter-sm rounded-base bg-terracotta-deep px-gutter-lg py-3 text-label-lg text-white transition-colors duration-150 hover:bg-main-text">
                <Map size={18} aria-hidden="true" />
                {t('home.map.explore')}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-md border border-neutral-border bg-warm-ivory p-gutter-md">
              <ValleyMapIllustration language={language} />
              <p className="mt-3 px-1 text-label-sm text-warm-taupe">{t('home.map.illustrationNote')}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
