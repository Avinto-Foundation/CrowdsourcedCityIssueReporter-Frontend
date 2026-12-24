import { Camera, ClipboardCheck, Radar, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const STEPS: { key: 'report' | 'review' | 'track'; icon: LucideIcon; iconClass: string }[] = [
  { key: 'report', icon: Camera, iconClass: 'bg-terracotta-tint text-terracotta-deep' },
  { key: 'review', icon: ClipboardCheck, iconClass: 'bg-neutral-subtle text-main-text' },
  { key: 'track', icon: Radar, iconClass: 'bg-sage-tint text-sage-deep' },
]

/** The three steps from report to resolution. The header's "About Us" link points here. */
export function HowItWorksSection() {
  const { t } = useTranslation()

  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-20 border-b border-neutral-border py-12 sm:py-section">
      <div className="mx-auto max-w-7xl px-gutter-md sm:px-page-margin">
        <div className="mb-gutter-xl flex max-w-2xl flex-col gap-gutter-xs">
          <h2 id="how-heading" className="text-headline-lg text-balance text-main-text">{t('home.how.heading')}</h2>
          <p className="text-body-md text-pretty text-warm-taupe">{t('home.how.description')}</p>
        </div>

        <ol className="grid grid-cols-1 items-stretch gap-gutter-lg lg:grid-cols-3">
          {STEPS.map(({ key, icon: Icon, iconClass }) => (
            <li key={key} className="flex h-full flex-col gap-gutter-md rounded-md border border-neutral-border bg-white p-gutter-lg">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-base ${iconClass}`}>
                <Icon size={24} aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <h3 className="text-title-lg text-main-text">{t(`home.how.${key}Title`)}</h3>
                <p className="text-body-md text-pretty text-warm-taupe">{t(`home.how.${key}Text`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
