import { useTranslation } from 'react-i18next'

type LogoTone = 'default' | 'inverse'

/** The Civic Valley mark: a location pin with a roofline, on teal (`inverse`: on white, for dark backgrounds). */
export function LogoMark({ size = 34, tone = 'default' }: { size?: number; tone?: LogoTone }) {
  const tile = tone === 'inverse' ? '#FFFFFF' : '#0F5C63'
  const pin = tone === 'inverse' ? '#0F5C63' : '#FFFFFF'

  return (
    <svg width={size} height={size} viewBox="0 0 34 34" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="1.5" y="1.5" width="31" height="31" rx="5" fill={tile} />
      <path d="M17 6.5C12.86 6.5 9.5 9.86 9.5 14C9.5 19 17 27.5 17 27.5C17 27.5 24.5 19 24.5 14C24.5 9.86 21.14 6.5 17 6.5Z" fill={pin} />
      <path d="M12.75 14.25L17 10.75L21.25 14.25" stroke={tile} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.25 14.25V18.25H19.75V14.25" stroke={tile} strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * The platform name in the reader's language, with the name in the other
 * script underneath, as on bilingual public signs in Nepal.
 */
export function Wordmark({ size = 'md', tone = 'default' }: { size?: 'md' | 'sm'; tone?: LogoTone }) {
  const { t, i18n } = useTranslation()
  const other = i18n.language === 'ne' ? 'en' : 'ne'
  const colour = tone === 'inverse' ? 'text-white' : 'text-teal'

  return (
    <span className="flex flex-col leading-none">
      <span className={`font-serif font-bold ${colour} ${size === 'md' ? 'text-[19px] leading-7' : 'text-[17px] leading-6'}`}>{t('app.name')}</span>
      <span lang={other} className={`text-label-sm leading-4 ${colour}`}>{i18n.getFixedT(other)('app.name')}</span>
    </span>
  )
}
