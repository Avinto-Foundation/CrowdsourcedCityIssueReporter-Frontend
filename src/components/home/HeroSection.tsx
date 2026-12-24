import { MapPinPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import heroImage from '../../assets/hero-kathmandu-street.webp'
import { usePreferences } from '../../lib/preferences'

/** Homepage introduction with the two main actions and the valley photograph. */
export function HeroSection() {
  const { t, i18n } = useTranslation()
  const { language } = usePreferences()
  // The design shows the headline in both languages: the other one sits below.
  const otherLanguage = language === 'en' ? 'ne' : 'en'
  const otherTitle = i18n.getFixedT(otherLanguage)('home.hero.title')

  return (
    <section aria-labelledby="hero-heading" className="border-b border-neutral-border py-10 sm:py-14 lg:py-section">
      <div className="mx-auto max-w-7xl px-gutter-md sm:px-page-margin">
        <div className="grid grid-cols-1 items-center gap-gutter-xl lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col gap-gutter-md lg:col-span-6">
            <div className="inline-flex items-center gap-gutter-sm self-start rounded-base border border-neutral-border bg-white px-3 py-1.5">
              <span className="h-2 w-2 rounded-full bg-muted-sage" aria-hidden="true" />
              <span className="text-label-sm text-warm-taupe">{t('home.hero.scope')}</span>
            </div>

            <h1 id="hero-heading" className="text-display-lg-mobile text-balance text-main-text lg:text-display-lg">
              {t('home.hero.title')}
            </h1>

            <p lang={otherLanguage} className="border-l-2 border-clay-beige py-0.5 pl-3 text-title-lg text-terracotta-deep">
              {otherTitle}
            </p>

            <p className="max-w-prose text-body-lg text-pretty text-warm-taupe">{t('home.hero.subtitle')}</p>
            <p className="text-label-lg text-main-text">{t('home.hero.tagline')}</p>

            <div className="flex flex-col items-stretch gap-gutter-md pt-gutter-sm sm:flex-row sm:items-center">
              <Link to="/report" className="inline-flex items-center justify-center gap-gutter-sm rounded-base bg-terracotta-deep px-gutter-lg py-3.5 text-label-lg text-white transition-colors duration-150 hover:bg-main-text">
                <MapPinPlus size={18} aria-hidden="true" />
                {t('home.hero.report')}
              </Link>
              <Link to="/issues" className="inline-flex items-center justify-center gap-gutter-sm rounded-base border border-neutral-border bg-white px-gutter-lg py-3.5 text-label-lg text-main-text transition-colors duration-150 hover:bg-neutral-subtle">
                {t('home.hero.explore')}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <figure className="rounded-lg border border-neutral-border bg-white p-2.5">
              <img src={heroImage} alt={t('home.hero.imageAlt')} width={1200} height={896} className="aspect-[4/3] w-full rounded-base object-cover" />
              <figcaption className="flex items-center justify-between gap-gutter-sm px-2 pt-3 pb-1">
                <span className="text-label-sm text-main-text">{t('home.hero.caption')}</span>
                <span className="text-label-sm text-warm-taupe">{t('home.hero.captionTag')}</span>
              </figcaption>
            </figure>
          </div>
        </div>
      </div>
    </section>
  )
}
