import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { textLinkClass } from '../components/ui/buttonStyles'

/** Placeholder for pages linked from the navigation that are not built yet. */
export function ComingSoonPage() {
  const { t } = useTranslation()

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-gutter-md px-gutter-md py-section sm:px-page-margin">
      <h1 className="text-headline-lg text-ink">{t('comingSoon.title')}</h1>
      <p className="text-body-lg text-muted">{t('comingSoon.message')}</p>
      <Link to="/" className={`self-start ${textLinkClass}`}>{t('comingSoon.home')}</Link>
    </div>
  )
}
