import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import bhaktapurPhoto from '../../assets/district-bhaktapur.webp'
import kathmanduPhoto from '../../assets/district-kathmandu.webp'
import lalitpurPhoto from '../../assets/district-lalitpur.webp'
import { listDistricts } from '../../lib/issues'
import { useAsync } from '../../lib/useAsync'

const DISTRICTS = [
  { key: 'kathmandu', name: 'Kathmandu', photo: kathmanduPhoto },
  { key: 'lalitpur', name: 'Lalitpur', photo: lalitpurPhoto },
  { key: 'bhaktapur', name: 'Bhaktapur', photo: bhaktapurPhoto },
] as const

/** A small sage valley-and-roofline sketch from the design, beside the banner text. */
function ValleySketch() {
  return (
    <svg width="128" height="72" viewBox="0 0 128 72" fill="none" aria-hidden="true" focusable="false" className="hidden shrink-0 sm:block">
      <path d="M4 60 C24 44 42 42 62 52 C82 40 102 42 124 60 V66 H4 Z" fill="#E5F6DB" />
      <path d="M10 62 C28 50 48 52 68 58 C88 48 106 50 120 62" stroke="#8A9A83" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M44 54 V44 H56 V54 M41 44 L50 37 L59 44 M44 39 L50 34 L56 39" stroke="#8A9A83" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M74 56 V47 H86 V56 M72 47 L80 41 L88 47" stroke="#8A9A83" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * One card per Valley district, linking to the issue list filtered by that
 * district, and a banner linking to all issues. The district ids come from
 * the backend; until they load (or if they cannot) the cards link to all issues.
 */
export function ExploreCommunitySection() {
  const { t } = useTranslation()
  const districts = useAsync((signal) => listDistricts(signal))

  function districtLink(name: string): string {
    const district = districts.status === 'success'
      ? districts.data.results.find((item) => item.district_name === name)
      : undefined

    return district ? `/issues?district=${district.id}` : '/issues'
  }

  return (
    <section id="explore-community" aria-labelledby="community-heading" className="border-y border-neutral-border bg-white py-12 sm:py-section">
      <div className="mx-auto max-w-7xl px-gutter-md sm:px-page-margin">
        <div className="mb-gutter-xl flex max-w-2xl flex-col gap-gutter-xs">
          <h2 id="community-heading" className="text-headline-lg text-balance text-main-text">{t('home.community.heading')}</h2>
          <p className="text-body-md text-pretty text-warm-taupe">{t('home.community.description')}</p>
        </div>

        {/* One column on phones, wide side-by-side cards on tablets, three columns from laptop width. */}
        <ul className="grid grid-cols-1 items-stretch gap-gutter-lg lg:grid-cols-3">
          {DISTRICTS.map(({ key, name, photo }) => (
            <li key={key}>
              <Link
                to={districtLink(name)}
                className="group flex h-full flex-col gap-gutter-md rounded-md border border-neutral-border bg-warm-ivory p-gutter-md transition-colors duration-150 hover:border-terracotta sm:flex-row sm:gap-gutter-lg lg:flex-col lg:gap-gutter-md"
              >
                <div className="aspect-[16/9] w-full shrink-0 overflow-hidden rounded-sm bg-neutral-subtle sm:w-2/5 lg:w-full">
                  <img
                    src={photo}
                    alt={t(`home.community.${key}Alt`)}
                    width={800}
                    height={450}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-gutter-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-muted-sage" aria-hidden="true" />
                    <h3 className="text-title-lg text-main-text">{t(`districts.${key}`)}</h3>
                  </div>
                  <p className="text-body-md text-pretty text-warm-taupe">{t(`home.community.${key}Text`)}</p>
                  <div className="mt-auto flex items-center justify-between border-t border-neutral-border pt-gutter-sm">
                    <span className="text-label-lg text-sage-deep transition-colors duration-150 group-hover:text-terracotta-deep">{t('home.community.exploreDistrict')}</span>
                    <ArrowRight size={18} aria-hidden="true" className="text-sage-deep transition-all duration-150 group-hover:translate-x-0.5 group-hover:text-terracotta-deep" />
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-gutter-lg flex flex-col justify-between gap-gutter-lg rounded-md border border-neutral-border bg-warm-ivory p-gutter-lg sm:px-gutter-xl sm:py-gutter-lg md:flex-row md:items-center">
          <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-center sm:gap-gutter-lg">
            <ValleySketch />
            <div className="flex flex-col gap-1">
              <h3 className="text-headline-md text-main-text">{t('home.community.bannerHeading')}</h3>
              <p className="text-body-md text-pretty text-warm-taupe">{t('home.community.bannerText')}</p>
            </div>
          </div>
          <Link to="/issues" className="inline-flex shrink-0 items-center justify-center gap-gutter-sm rounded-base bg-terracotta-deep px-gutter-lg py-3 text-label-lg text-white transition-colors duration-150 hover:bg-main-text">
            {t('home.community.exploreAll')}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}
