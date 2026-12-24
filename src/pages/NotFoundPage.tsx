import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

export function NotFoundPage() {
  const { t } = useTranslation()

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-gutter-md px-gutter-md py-section sm:px-page-margin">
      <h1 className="text-headline-lg text-main-text">{t('notFound.title')}</h1>
      <p className="text-body-lg text-warm-taupe">{t('notFound.message')}</p>
      <Link to="/" className="self-start text-label-lg text-terracotta-deep underline hover:text-main-text">{t('notFound.home')}</Link>
    </div>
  )
}
