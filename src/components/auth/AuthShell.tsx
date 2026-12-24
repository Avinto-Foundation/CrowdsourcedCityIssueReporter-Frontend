import { CircleCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { ValleyIllustration } from '../illustrations/ValleyIllustration'

interface AuthShellProps {
  title: string
  description: string
  children: ReactNode
}

const POINT_KEYS = ['auth.shell.pointReport', 'auth.shell.pointFollow', 'auth.shell.pointVote'] as const

/**
 * Frame for the login and register pages: the form in a card, with a photo
 * panel beside it on large screens.
 */
export function AuthShell({ title, description, children }: AuthShellProps) {
  const { t } = useTranslation()

  return (
    <div className="mx-auto max-w-6xl px-gutter-md py-12 sm:px-page-margin lg:py-section">
      <div className="grid overflow-hidden rounded-lg border border-neutral-border bg-white lg:grid-cols-2">
        <aside className="relative hidden flex-col justify-end lg:flex" aria-label={t('auth.shell.label')}>
          <ValleyIllustration fit="slice" className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-main-text/90 via-main-text/50 via-35% to-transparent to-60%" aria-hidden="true" />
          <div className="relative flex flex-col gap-gutter-md p-gutter-xl text-white">
            <p className="text-headline-md text-balance">{t('auth.shell.heading')}</p>
            <ul className="flex flex-col gap-gutter-sm">
              {POINT_KEYS.map((key) => (
                <li key={key} className="flex items-start gap-gutter-sm text-body-md">
                  <CircleCheck size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
                  {t(key)}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <div className="flex flex-col gap-gutter-lg px-gutter-md py-gutter-xl sm:px-12 sm:py-12">
          <div className="flex flex-col gap-gutter-sm">
            <h1 className="text-headline-lg text-main-text">{title}</h1>
            <p className="text-body-md text-pretty text-warm-taupe">{description}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
