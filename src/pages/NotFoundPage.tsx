import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { textLinkClass } from '../components/ui/buttonStyles'

export function NotFoundPage() {
  const { t } = useTranslation()

  return (
    <div className="mx-(--page-mx) flex max-w-2xl flex-col gap-gutter-md px-gutter-md py-(--page-pad-y) sm:px-page-margin">
      <h1 className="text-headline-lg text-ink">{t('notFound.title')}</h1>
      <p className="text-body-lg text-muted">{t('notFound.message')}</p>
      <Link to="/" className={`self-start ${textLinkClass}`}>{t('notFound.home')}</Link>
    </div>
  )
}
