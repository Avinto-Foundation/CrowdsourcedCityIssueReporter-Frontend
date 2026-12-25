import { useTranslation } from 'react-i18next'

import { formatNumber } from '../../lib/dates'
import { issueImageUrl, listIssueImages } from '../../lib/issues'
import { usePreferences } from '../../lib/preferences'
import type { IssueImage } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { ErrorMessage } from '../forms/ErrorMessage'

function PhotoGroup({ heading, photos, altKey, title }: { heading: string; photos: IssueImage[]; altKey: string; title: string }) {
  const { t } = useTranslation()
  const { language } = usePreferences()

  return (
    <div className="flex flex-col gap-gutter-sm">
      <h3 className="text-title-md text-ink">{heading}</h3>
      <ul className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-3">
        {photos.map((photo, index) => (
          <li key={photo.id}>
            <a
              href={issueImageUrl(photo.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="block aspect-[4/3] overflow-hidden rounded-sm border border-line bg-subtle transition-opacity duration-150 hover:opacity-90"
            >
              <img
                src={issueImageUrl(photo.id)}
                alt={t(altKey, { number: formatNumber(index + 1, language), title })}
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <span className="sr-only"> ({t('issueDetail.openPhoto')})</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * A report's photos: the reporter's, then the progress photos staff added.
 * Change `reloadKey` to load them again, for example after an upload.
 */
export function IssuePhotos({ issueId, title, reloadKey = 0 }: { issueId: number; title: string; reloadKey?: number }) {
  const { t } = useTranslation()
  const images = useAsync((signal) => listIssueImages(issueId, signal), [issueId, reloadKey])

  let content
  if (images.status === 'loading') {
    content = <div className="aspect-[4/3] w-full animate-pulse rounded-sm bg-subtle motion-reduce:animate-none sm:aspect-[3/1]" />
  } else if (images.status === 'error') {
    content = <ErrorMessage size="md">{t('issueDetail.photosError')}</ErrorMessage>
  } else {
    const reporter = images.data.results.filter((image) => image.image_type === 'Reporter')
    const progress = images.data.results.filter((image) => image.image_type === 'Progress')
    content = reporter.length + progress.length === 0
      ? <p className="text-body-md text-muted">{t('issueDetail.noPhotos')}</p>
      : (
        <>
          {reporter.length > 0 && <PhotoGroup heading={t('issueDetail.reporterPhotos')} photos={reporter} altKey="issueDetail.photoAlt" title={title} />}
          {progress.length > 0 && <PhotoGroup heading={t('issueDetail.progressPhotos')} photos={progress} altKey="issueDetail.progressPhotoAlt" title={title} />}
        </>
      )
  }

  return (
    <section aria-labelledby="photos-heading" className="flex flex-col gap-gutter-md">
      <h2 id="photos-heading" className="text-title-lg text-teal">{t('issueDetail.photos')}</h2>
      {content}
    </section>
  )
}
