import type { Language } from '../../lib/dates'

const LABELS = {
  en: { kathmandu: 'KATHMANDU', lalitpur: 'LALITPUR', bhaktapur: 'BHAKTAPUR', kalanki: 'Kalanki', maharajgunj: 'Maharajgunj', baneshwor: 'New Baneshwor', patan: 'Patan', thimi: 'Thimi', bagmati: 'Bagmati River' },
  ne: { kathmandu: 'काठमाडौं', lalitpur: 'ललितपुर', bhaktapur: 'भक्तपुर', kalanki: 'कलङ्की', maharajgunj: 'महाराजगञ्ज', baneshwor: 'नयाँ बानेश्वर', patan: 'पाटन', thimi: 'ठिमी', bagmati: 'बागमती नदी' },
}

/**
 * Decorative sketch of the Kathmandu Valley (rivers, Ring Road and Araniko
 * Highway) from the homepage design. It is not a real map, so it is hidden
 * from screen readers; the interactive map is on the Explore Map page.
 */
export function ValleyMapIllustration({ language }: { language: Language }) {
  const label = LABELS[language]
  const font = language === 'ne' ? '"Noto Sans Devanagari", sans-serif' : '"Manrope Variable", sans-serif'

  return (
    <svg viewBox="0 0 680 430" className="block h-auto w-full rounded-sm border border-neutral-border" aria-hidden="true" focusable="false">
      <rect width="680" height="430" fill="#F8F5EF" />
      <path d="M0 0 H680 V430 H0 Z M80 65 C155 35 280 35 375 68 C450 95 545 105 605 160 C635 205 625 295 570 335 C495 375 390 365 325 385 C235 405 135 385 85 330 C45 275 45 135 80 65 Z" fill="#F2ECE2" fillRule="evenodd" />
      <path d="M0 108 H680 M0 215 H680 M0 322 H680 M170 0 V430 M340 0 V430 M510 0 V430" stroke="#E8D9C8" strokeWidth="0.75" strokeDasharray="3 4" />
      <path d="M198 42 C192 98 188 148 182 204 C178 232 175 248 168 264" fill="none" stroke="#8A9A83" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      <path d="M368 48 C340 105 318 152 290 198 C258 240 212 258 168 264 C135 270 105 315 82 390" fill="none" stroke="#8A9A83" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
      <path d="M405 142 C372 178 334 206 290 198" fill="none" stroke="#8A9A83" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
      <path d="M585 256 C520 264 460 258 408 246 C362 235 322 218 290 198" fill="none" stroke="#8A9A83" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
      <path d="M118 205 C115 142 152 96 225 90 C295 85 335 125 335 190 C335 262 295 318 228 322 C162 326 122 276 118 205 Z" fill="none" stroke="#E2D5C5" strokeWidth="5" />
      <path d="M118 205 C115 142 152 96 225 90 C295 85 335 125 335 190 C335 262 295 318 228 322 C162 326 122 276 118 205 Z" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
      <path d="M316 238 C365 234 420 228 475 236 C522 242 562 252 605 266" fill="none" stroke="#E2D5C5" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M316 238 C365 234 420 228 475 236 C522 242 562 252 605 266" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      <path d="M118 205 L335 198 M225 90 L228 322 M225 182 L316 238 M65 215 L118 205" fill="none" stroke="#E8D9C8" strokeWidth="1.5" strokeLinecap="round" />
      <g fontFamily={font} fill="#302824" fontSize="13" fontWeight="700" letterSpacing={language === 'ne' ? 0 : 0.6}>
        <text x="195" y="148">{label.kathmandu}</text>
        <text x="196" y="294">{label.lalitpur}</text>
        <text x="488" y="216">{label.bhaktapur}</text>
      </g>
      <g fontFamily={font} fill="#6C6258" fontSize="10" fontWeight="600">
        <text x="82" y="196">{label.kalanki}</text>
        <text x="206" y="78">{label.maharajgunj}</text>
        <text x="250" y="212">{label.baneshwor}</text>
        <text x="204" y="274">{label.patan}</text>
        <text x="382" y="220">{label.thimi}</text>
        <text x="112" y="346" fontSize="9.5" fontWeight="500">{label.bagmati}</text>
      </g>
    </svg>
  )
}
