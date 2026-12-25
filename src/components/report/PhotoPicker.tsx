import { ImagePlus, LoaderCircle, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { formatNumber } from '../../lib/dates'
import { ACCEPTED_PHOTO_TYPES, MAX_REPORT_PHOTOS, PhotoError, prepareReportPhoto } from '../../lib/photos'
import { usePreferences } from '../../lib/preferences'
import { ErrorMessage } from '../forms/ErrorMessage'
import { buttonClass } from '../ui/buttonStyles'

/** A photo ready to upload, with a preview address. */
export interface ChosenPhoto {
  id: string
  blob: Blob
  name: string
  previewUrl: string
}

interface PhotoPickerProps {
  photos: ChosenPhoto[]
  onChange: (photos: ChosenPhoto[]) => void
  disabled?: boolean
}

/** File name for a prepared photo: always a JPEG. */
function jpegName(name: string): string {
  return `${name.replace(/\.[^.]+$/, '') || 'photo'}.jpg`
}

/** Choose up to three photos, see them, and remove any before sending. */
export function PhotoPicker({ photos, onChange, disabled = false }: PhotoPickerProps) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const input = useRef<HTMLInputElement>(null)
  const [processing, setProcessing] = useState(0)
  const [problems, setProblems] = useState<string[]>([])
  const hintId = useId()
  const photosRef = useRef(photos)

  useEffect(() => {
    photosRef.current = photos
  })

  // Free the previews when the picker goes away.
  useEffect(() => () => photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.previewUrl)), [])

  const room = MAX_REPORT_PHOTOS - photos.length - processing

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length === 0) return

    const found: string[] = []
    const accepted = files.slice(0, Math.max(room, 0))
    if (files.length > accepted.length) found.push(t('report.photos.tooMany'))

    setProcessing((count) => count + accepted.length)
    const prepared: ChosenPhoto[] = []
    for (const file of accepted) {
      try {
        const blob = await prepareReportPhoto(file)
        prepared.push({ id: crypto.randomUUID(), blob, name: jpegName(file.name), previewUrl: URL.createObjectURL(blob) })
      } catch (error) {
        const reason = error instanceof PhotoError ? error.reason : 'unreadable'
        found.push(t(`report.photos.${reason}`, { name: file.name }))
      }
    }
    setProcessing((count) => count - accepted.length)
    setProblems(found)
    if (prepared.length) onChange([...photosRef.current, ...prepared])
  }

  function remove(photo: ChosenPhoto) {
    URL.revokeObjectURL(photo.previewUrl)
    setProblems([])
    onChange(photos.filter((item) => item.id !== photo.id))
    input.current?.focus()
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {(photos.length > 0 || processing > 0) && (
        <ul className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-3">
          {photos.map((photo, index) => (
            <li key={photo.id} className="relative aspect-[4/3] overflow-hidden rounded-sm border border-line bg-subtle">
              <img src={photo.previewUrl} alt={t('report.photos.previewAlt', { number: formatNumber(index + 1, language) })} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => remove(photo)}
                disabled={disabled}
                aria-label={t('report.photos.remove', { number: formatNumber(index + 1, language) })}
                className="absolute top-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-ink/75 text-white transition-colors duration-150 hover:bg-ink"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
          {Array.from({ length: processing }, (_, index) => (
            <li key={`processing-${index}`} className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-sm border border-line bg-subtle text-label-sm text-muted">
              <LoaderCircle size={22} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
              {t('report.photos.processing')}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-1.5">
        {/* The real file input is hidden; its label is styled as a button. */}
        <input
          ref={input}
          id={`${hintId}-input`}
          type="file"
          accept={ACCEPTED_PHOTO_TYPES.join(',')}
          multiple
          disabled={disabled || room <= 0}
          aria-describedby={hintId}
          onChange={handleFiles}
          className="peer sr-only"
        />
        <label
          htmlFor={`${hintId}-input`}
          className={`${buttonClass('secondary')} cursor-pointer self-start peer-focus-visible:outline-3 peer-focus-visible:outline-teal/40 peer-disabled:cursor-not-allowed peer-disabled:opacity-60`}
        >
          <ImagePlus size={18} aria-hidden="true" />
          {photos.length === 0 ? t('report.photos.add') : t('report.photos.addMore')}
        </label>
        <p id={hintId} className="text-label-sm text-muted">{t('report.photos.hint')}</p>
      </div>

      {problems.length > 0 && (
        <div role="alert" className="flex flex-col gap-1">
          {problems.map((problem) => <ErrorMessage key={problem}>{problem}</ErrorMessage>)}
        </div>
      )}
    </div>
  )
}
