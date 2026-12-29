import { lazy, Suspense, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'

import { ErrorMessage } from '../components/forms/ErrorMessage'
import { FormAlert } from '../components/forms/FormAlert'
import { SelectField } from '../components/forms/SelectField'
import { SubmitButton } from '../components/forms/SubmitButton'
import { inputClass, TextField } from '../components/forms/TextField'
import { IssueCard } from '../components/issues/IssueCard'
import { PhotoPicker, type ChosenPhoto } from '../components/report/PhotoPicker'
import { textLinkClass } from '../components/ui/buttonStyles'
import { ApiError } from '../lib/api'
import { formatNumber } from '../lib/dates'
import { errorsFromRequest, FORM_ERROR_KEY, type FieldErrors } from '../lib/formErrors'
import {
  checkDuplicates,
  createIssue,
  listCategories,
  listDistricts,
  listMunicipalities,
  listWards,
  uploadReportPhoto,
  type LatLng,
} from '../lib/issues'
import { usePreferences } from '../lib/preferences'
import { useSession } from '../lib/session'
import { useAsync } from '../lib/useAsync'

const never = () => new Promise<never>(() => {})

// The map library is large, so it is only downloaded when this page opens.
const LocationPicker = lazy(() => import('../components/report/LocationPicker').then((module) => ({ default: module.LocationPicker })))

/** The backend's limit for a title. */
const MAX_TITLE_LENGTH = 255

/** Fields in the order they appear, for moving focus to the first error. */
const FIELD_ORDER = ['district', 'municipality', 'ward', 'location', 'category', 'title', 'description'] as const

/** What the details page shows after a report is sent. */
export interface SubmittedState {
  submitted: true
  photosFailed: number
}

function idParam(value: string | null): string {
  return value && /^[1-9]\d*$/.test(value) ? value : ''
}

/** A numbered part of the form, with a heading and a short explanation. */
function FormStep({ id, heading, description, children }: { id: string; heading: string; description: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-gutter-lg rounded-lg border border-line bg-surface p-gutter-md sm:p-gutter-lg">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-heading`} className="text-title-lg text-teal">{heading}</h2>
        <p className="text-body-sm text-muted">{description}</p>
      </div>
      {children}
    </section>
  )
}

/** Reports of the same type near the pin, so a resident can follow one instead of reporting it again. */
function NearbyReports({ category, location }: { category: number; location: LatLng }) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const nearby = useAsync((signal) => checkDuplicates(category, location, signal), [category, location])

  // The check only helps; if it fails, the resident can still report.
  if (nearby.status !== 'success' || nearby.data.count === 0) return null
  const { count, radius_meters: radius, possible_duplicates: matches } = nearby.data

  return (
    <section aria-labelledby="nearby-heading" aria-live="polite" className="flex flex-col gap-gutter-md rounded-lg border border-marigold/50 bg-marigold-tint p-gutter-md sm:p-gutter-lg">
      <div className="flex flex-col gap-1">
        <h2 id="nearby-heading" className="text-title-lg text-ink">
          {t('report.duplicates.heading', { count, number: formatNumber(count, language) })}
        </h2>
        <p className="text-body-sm text-body">{t('report.duplicates.description', { radius: formatNumber(radius, language) })}</p>
      </div>
      <ul className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
        {matches.slice(0, 4).map((match) => (
          <li key={match.issue.id} className="flex flex-col gap-1">
            <p className="text-label-sm font-semibold text-ink">
              {t('report.duplicates.distance', { distance: formatNumber(Math.round(match.distance_meters), language) })}
            </p>
            <IssueCard issue={match.issue} newTab />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The form itself, for a signed-in resident. */
function ReportForm() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const nepali = language === 'ne'
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const formRef = useRef<HTMLFormElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const locationButton = useRef<HTMLButtonElement>(null)

  const [values, setValues] = useState({
    district: idParam(params.get('district')),
    municipality: idParam(params.get('municipality')),
    ward: idParam(params.get('ward')),
    category: '',
    title: '',
    description: '',
  })
  const [location, setLocation] = useState<LatLng | null>(null)
  const [photos, setPhotos] = useState<ChosenPhoto[]>([])
  const [errors, setErrors] = useState<FieldErrors>({})
  const [stage, setStage] = useState<'idle' | 'creating' | 'uploading'>('idle')
  const busy = stage !== 'idle'

  const districts = useAsync((signal) => listDistricts(signal))
  const municipalities = useAsync((signal) => (values.district ? listMunicipalities(Number(values.district), signal) : never()), [values.district])
  const wards = useAsync((signal) => (values.municipality ? listWards(Number(values.municipality), signal) : never()), [values.municipality])
  const categories = useAsync((signal) => listCategories(signal))
  const placesFailed = [districts, municipalities, wards].some((list) => list.status === 'error')

  function update(changes: Partial<typeof values>) {
    setValues((current) => ({ ...current, ...changes }))
    setErrors((current) => {
      const next = { ...current }
      for (const key of Object.keys(changes)) delete next[key]
      return next
    })
  }

  function focusFirst(found: FieldErrors) {
    const field = FIELD_ORDER.find((name) => found[name])
    if (!field) return false
    if (field === 'location') {
      locationButton.current?.focus()
    } else {
      const element = formRef.current?.elements.namedItem(field)
      // The category is a group of radio buttons: focus the first one.
      const target = element instanceof RadioNodeList ? element[0] : element
      if (target instanceof HTMLElement) target.focus()
    }
    return true
  }

  function validate(): FieldErrors {
    const found: FieldErrors = {}
    if (!values.district) found.district = t('home.finder.errors.district')
    else if (!values.municipality) found.municipality = t('home.finder.errors.municipality')
    else if (!values.ward) found.ward = t('home.finder.errors.ward')
    if (!location) found.location = t('report.errors.location')
    if (!values.category) found.category = t('report.errors.category')
    if (!values.title.trim()) found.title = t('report.errors.title')
    if (!values.description.trim()) found.description = t('report.errors.description')
    return found
  }

  /** Turn a failed create request into messages next to the fields. */
  function serverErrors(error: unknown): FieldErrors {
    if (error instanceof ApiError && error.status === 403) return { [FORM_ERROR_KEY]: t('report.errors.forbidden') }
    const found = errorsFromRequest(error, t)
    const mapped: FieldErrors = {}
    for (const [field, message] of Object.entries(found)) {
      if (field === 'latitude' || field === 'longitude') mapped.location = message
      else if (field === 'location') mapped.location = t('report.errors.outside')
      else mapped[field] = message
    }
    return mapped
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validate()
    setErrors(found)
    if (focusFirst(found) || !location) return

    setStage('creating')
    let issueId: number
    try {
      const issue = await createIssue({
        category: Number(values.category),
        ward: Number(values.ward),
        title: values.title.trim(),
        description: values.description.trim(),
        location,
      })
      issueId = issue.id
    } catch (error) {
      const mapped = serverErrors(error)
      setErrors(mapped)
      setStage('idle')
      if (!focusFirst(mapped)) setTimeout(() => alertRef.current?.focus())
      return
    }

    // The report exists now; a photo that fails to upload does not undo it.
    setStage('uploading')
    let photosFailed = 0
    for (const photo of photos) {
      try {
        await uploadReportPhoto(issueId, photo.blob, photo.name)
      } catch {
        photosFailed += 1
      }
    }
    const state: SubmittedState = { submitted: true, photosFailed }
    navigate(`/issues/${issueId}`, { state })
  }

  const placeholder = (ready: boolean, loading: boolean, waitingFor: string) => {
    if (!ready) return waitingFor
    return loading ? t('home.finder.loading') : t('home.finder.choose')
  }

  return (
    <div className="mx-(--page-mx) flex max-w-3xl flex-col gap-gutter-xl px-gutter-md py-(--page-pad-y) sm:px-page-margin">
      <div className="flex flex-col gap-gutter-sm">
        <h1 className="text-headline-lg text-balance text-teal">{t('report.title')}</h1>
        <p className="text-body-md text-pretty text-muted">{t('report.description')}</p>
      </div>

      {errors[FORM_ERROR_KEY] && <FormAlert tone="error" ref={alertRef}>{errors[FORM_ERROR_KEY]}</FormAlert>}

      <form ref={formRef} noValidate onSubmit={handleSubmit} aria-label={t('report.title')} className="flex flex-col gap-gutter-lg">
        <FormStep id="where" heading={t('report.where.heading')} description={t('report.where.description')}>
          <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
            <SelectField
              label={t('home.finder.district')}
              name="district"
              value={values.district}
              error={errors.district}
              onChange={(event) => update({ district: event.target.value, municipality: '', ward: '' })}
            >
              <option value="">{districts.status === 'loading' ? t('home.finder.loading') : t('home.finder.choose')}</option>
              {districts.status === 'success' &&
                districts.data.results.map((item) => (
                  <option key={item.id} value={item.id}>{nepali ? item.district_name_ne : item.district_name}</option>
                ))}
            </SelectField>
            <SelectField
              label={t('home.finder.municipality')}
              name="municipality"
              value={values.municipality}
              disabled={!values.district}
              error={errors.municipality}
              onChange={(event) => update({ municipality: event.target.value, ward: '' })}
            >
              <option value="">{placeholder(Boolean(values.district), municipalities.status === 'loading', t('home.finder.districtFirst'))}</option>
              {values.district && municipalities.status === 'success' &&
                municipalities.data.map((item) => (
                  <option key={item.id} value={item.id}>{nepali ? item.municipality_name_ne : item.municipality_name}</option>
                ))}
            </SelectField>
            <SelectField
              label={t('home.finder.ward')}
              name="ward"
              value={values.ward}
              disabled={!values.municipality}
              error={errors.ward}
              onChange={(event) => update({ ward: event.target.value })}
            >
              <option value="">{placeholder(Boolean(values.municipality), wards.status === 'loading', t('home.finder.municipalityFirst'))}</option>
              {values.municipality && wards.status === 'success' &&
                wards.data.map((item) => (
                  <option key={item.id} value={item.id}>{t('home.finder.wardOption', { number: formatNumber(item.ward_number, language) })}</option>
                ))}
            </SelectField>
          </div>
          {placesFailed && <ErrorMessage role="alert">{t('home.finder.unavailable')}</ErrorMessage>}

          <Suspense fallback={<div className="h-96 animate-pulse rounded-sm bg-subtle motion-reduce:animate-none" />}>
            <LocationPicker
              ref={locationButton}
              value={location}
              error={errors.location}
              onChange={(picked) => {
                setLocation(picked)
                setErrors((current) => ({ ...current, location: '' }))
              }}
            />
          </Suspense>
        </FormStep>

        <FormStep id="what" heading={t('report.what.heading')} description={t('report.what.description')}>
          <fieldset className="flex flex-col gap-gutter-sm" aria-describedby={errors.category ? 'category-error' : undefined}>
            <legend className="mb-gutter-sm text-label-lg text-ink">{t('report.category')}</legend>
            {categories.status === 'error' && <ErrorMessage>{t('report.errors.categoryUnavailable')}</ErrorMessage>}
            {categories.status === 'loading' && <div className="h-32 animate-pulse rounded-sm bg-subtle motion-reduce:animate-none" />}
            {categories.status === 'success' && (
              <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
                {categories.data.results.map((category) => (
                  <label
                    key={category.id}
                    className={`flex cursor-pointer items-start gap-gutter-sm rounded-sm border px-gutter-md py-gutter-sm transition-colors duration-150 has-[:checked]:border-teal has-[:checked]:bg-teal-tint has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-teal ${
                      errors.category ? 'border-wine' : 'border-line-strong hover:border-teal'
                    }`}
                  >
                    <input
                      type="radio"
                      name="category"
                      value={category.id}
                      checked={values.category === String(category.id)}
                      onChange={(event) => update({ category: event.target.value })}
                      className="mt-1.5 accent-teal"
                    />
                    <span className="flex flex-col">
                      <span className="text-title-md text-ink">{nepali ? category.category_name_ne : category.category_name_en}</span>
                      <span className="text-label-sm text-muted">{nepali ? category.description_ne : category.description_en}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
            {errors.category && <ErrorMessage id="category-error">{errors.category}</ErrorMessage>}
          </fieldset>

          <TextField
            label={t('report.fields.title')}
            name="title"
            hint={t('report.hints.title')}
            maxLength={MAX_TITLE_LENGTH}
            value={values.title}
            error={errors.title || undefined}
            onChange={(event) => update({ title: event.target.value })}
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="report-description" className="text-label-lg text-ink">{t('report.fields.description')}</label>
            <textarea
              id="report-description"
              name="description"
              rows={5}
              required
              value={values.description}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby="report-description-message"
              onChange={(event) => update({ description: event.target.value })}
              className={`${inputClass} resize-y ${errors.description ? 'border-wine' : 'border-line-strong'}`}
            />
            {errors.description ? (
              <ErrorMessage id="report-description-message">{errors.description}</ErrorMessage>
            ) : (
              <p id="report-description-message" className="text-label-sm text-muted">{t('report.hints.description')}</p>
            )}
          </div>
        </FormStep>

        {values.category && location && <NearbyReports category={Number(values.category)} location={location} />}

        <FormStep id="photos" heading={t('report.photos.heading')} description={t('report.photos.description')}>
          <PhotoPicker photos={photos} onChange={setPhotos} disabled={busy} />
        </FormStep>

        <SubmitButton busy={busy} busyLabel={stage === 'uploading' ? t('report.uploadingPhotos') : t('report.submitting')}>
          {t('report.submit')}
        </SubmitButton>
      </form>
    </div>
  )
}

/** Report an issue. Guests are sent to log in first; staff accounts are told they cannot report. */
export function ReportPage() {
  const { t } = useTranslation()
  const { user, ready } = useSession()
  const { pathname, search } = useLocation()

  if (!ready) {
    return <p role="status" className="mx-auto max-w-3xl px-gutter-md py-section text-body-md text-muted sm:px-page-margin">{t('home.finder.loading')}</p>
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: `${pathname}${search}` }} />
  }

  if (user.role !== 'Registered User') {
    return (
      <div className="mx-(--page-mx) flex max-w-2xl flex-col gap-gutter-md px-gutter-md py-(--page-pad-y) sm:px-page-margin">
        <h1 className="text-headline-lg text-ink">{t('report.staffTitle')}</h1>
        <p className="text-body-lg text-muted">{t('report.staffMessage')}</p>
        <Link to="/issues" className={`self-start ${textLinkClass}`}>{t('report.staffLink')}</Link>
      </div>
    )
  }

  return <ReportForm />
}
