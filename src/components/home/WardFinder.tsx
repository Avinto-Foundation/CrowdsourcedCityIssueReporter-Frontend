import { ArrowRight } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { formatNumber } from '../../lib/dates'
import { listDistricts, listMunicipalities, listWards } from '../../lib/issues'
import { usePreferences } from '../../lib/preferences'
import { useAsync } from '../../lib/useAsync'
import { SelectField } from '../forms/SelectField'
import { buttonClass } from '../ui/buttonStyles'
import { ErrorMessage } from '../forms/ErrorMessage'

type Step = 'district' | 'municipality' | 'ward'

const never = () => new Promise<never>(() => {})

/**
 * "Where is the problem?" Reporting starts on the homepage with the one
 * question that matters most. Places in the valley are found by district,
 * municipality and ward rather than street address, so the card asks for
 * those, then continues to the report form with the ward chosen. It sits on
 * the hero photo under the headline: one row on wide screens, stacked on
 * narrow ones.
 */
export function WardFinder() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const navigate = useNavigate()
  const nepali = language === 'ne'

  const [district, setDistrict] = useState('')
  const [municipality, setMunicipality] = useState('')
  const [ward, setWard] = useState('')
  const [missing, setMissing] = useState<Step | null>(null)
  const fields = { district: useRef<HTMLSelectElement>(null), municipality: useRef<HTMLSelectElement>(null), ward: useRef<HTMLSelectElement>(null) }

  const districts = useAsync((signal) => listDistricts(signal))
  const municipalities = useAsync((signal) => (district ? listMunicipalities(Number(district), signal) : never()), [district])
  const wards = useAsync((signal) => (municipality ? listWards(Number(municipality), signal) : never()), [municipality])
  const failed = [districts, municipalities, wards].some((list) => list.status === 'error')

  const placeholder = (ready: boolean, loading: boolean, waitingFor: string) => {
    if (!ready) return waitingFor
    return loading ? t('home.finder.loading') : t('home.finder.choose')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const firstMissing: Step | null = !district ? 'district' : !municipality ? 'municipality' : !ward ? 'ward' : null
    setMissing(firstMissing)
    if (firstMissing) {
      fields[firstMissing].current?.focus()
      return
    }
    navigate(`/report?ward=${ward}`)
  }

  const errorFor = (step: Step) => (missing === step ? t(`home.finder.errors.${step}`) : undefined)

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby="finder-heading"
      className="flex flex-col gap-gutter-md"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="finder-heading" className="text-title-lg text-white">{t('home.finder.heading')}</h2>
        <p className="text-body-md text-white/85">{t('home.finder.description')}</p>
      </div>

      <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-start">
        <SelectField
          tone="inverse"
          ref={fields.district}
          label={t('home.finder.district')}
          name="district"
          value={district}
          error={errorFor('district')}
          onChange={(event) => {
            setDistrict(event.target.value)
            setMunicipality('')
            setWard('')
            setMissing(null)
          }}
        >
          <option value="">{districts.status === 'loading' ? t('home.finder.loading') : t('home.finder.choose')}</option>
          {districts.status === 'success' &&
            districts.data.results.map((item) => (
              <option key={item.id} value={item.id}>{nepali ? item.district_name_ne : item.district_name}</option>
            ))}
        </SelectField>

        <SelectField
          tone="inverse"
          ref={fields.municipality}
          label={t('home.finder.municipality')}
          name="municipality"
          value={municipality}
          disabled={!district}
          error={errorFor('municipality')}
          onChange={(event) => {
            setMunicipality(event.target.value)
            setWard('')
            setMissing(null)
          }}
        >
          <option value="">{placeholder(Boolean(district), municipalities.status === 'loading', t('home.finder.districtFirst'))}</option>
          {district && municipalities.status === 'success' &&
            municipalities.data.map((item) => (
              <option key={item.id} value={item.id}>{nepali ? item.municipality_name_ne : item.municipality_name}</option>
            ))}
        </SelectField>

        <SelectField
          tone="inverse"
          ref={fields.ward}
          label={t('home.finder.ward')}
          name="ward"
          value={ward}
          disabled={!municipality}
          error={errorFor('ward')}
          onChange={(event) => {
            setWard(event.target.value)
            setMissing(null)
          }}
        >
          <option value="">{placeholder(Boolean(municipality), wards.status === 'loading', t('home.finder.municipalityFirst'))}</option>
          {municipality && wards.status === 'success' &&
            wards.data.map((item) => (
              <option key={item.id} value={item.id}>{t('home.finder.wardOption', { number: formatNumber(item.ward_number, language) })}</option>
            ))}
        </SelectField>

        {/* Lines up with the lists, below their labels (label 22px + 6px gap). */}
        <button type="submit" className={`${buttonClass()} w-full md:col-span-3 lg:col-span-1 lg:mt-7 lg:min-w-44`}>
          {t('home.finder.continue')}
          <ArrowRight size={20} aria-hidden="true" />
        </button>
      </div>

      {failed && <ErrorMessage role="alert" tone="inverse">{t('home.finder.unavailable')}</ErrorMessage>}
    </form>
  )
}
