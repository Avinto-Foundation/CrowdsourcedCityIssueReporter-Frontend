import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import photoLarge from '../../assets/patan-durbar-square-2400.webp'
import photoSmall from '../../assets/patan-durbar-square-1280.webp'
import { ValleyFigures } from './ValleyFigures'
import { WardFinder } from './WardFinder'

/**
 * Opening section: a photograph of Patan Durbar Square carrying what the
 * platform does, the first step of a report and live figures.
 */
export function HeroSection() {
  const { t } = useTranslation()

  return (
    <section aria-labelledby="hero-heading">
      <div className="relative isolate overflow-hidden bg-teal-deep">
        <img
          src={photoSmall}
          srcSet={`${photoSmall} 1280w, ${photoLarge} 2400w`}
          sizes="100vw"
          width={2400}
          height={1600}
          alt={t('home.hero.photoAlt')}
          fetchPriority="high"
          className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_62%]"
        />
        {/* Shade for legible white text: behind the headline on the left and the form along the bottom. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(8,32,35,0.94)_0%,rgba(8,32,35,0.6)_38%,rgba(8,32,35,0)_65%),linear-gradient(90deg,rgba(8,32,35,0.84)_0%,rgba(8,32,35,0.6)_45%,rgba(8,32,35,0.05)_80%,rgba(8,32,35,0)_100%)]"
        />
        <div className="absolute inset-x-0 top-gutter-md hidden sm:block">
          <p className="mx-auto max-w-7xl px-page-margin text-right text-label-sm text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.75)]">
            {t('home.hero.photoCaption')}
          </p>
        </div>
        <div className="mx-auto flex max-w-7xl flex-col gap-gutter-lg px-gutter-md pt-14 pb-12 sm:px-page-margin lg:pt-24 lg:pb-16">
          <h1 id="hero-heading" className="max-w-2xl text-display-lg-mobile text-balance text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.35)] sm:text-display-lg">
            {t('home.hero.heading')}
          </h1>
          <p className="max-w-xl text-body-lg text-pretty text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.45)]">{t('home.hero.description')}</p>
          <div className="mt-gutter-lg lg:mt-gutter-xl">
            <WardFinder />
          </div>
          <p className="text-body-md text-white/85">
            {t('home.hero.browsePrompt')}{' '}
            <Link
              to="/issues"
              className="font-semibold text-white underline decoration-white/50 decoration-2 underline-offset-4 transition-colors duration-150 hover:decoration-white"
            >
              {t('home.hero.browseLink')}
            </Link>
          </p>
        </div>
        <div className="mx-auto max-w-7xl px-gutter-md sm:px-page-margin">
          <ValleyFigures />
        </div>
      </div>
    </section>
  )
}
