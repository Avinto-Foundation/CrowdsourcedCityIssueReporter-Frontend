import { CircleCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import photo from '../../assets/patan-durbar-square-1280.webp'

interface AuthShellProps {
  title: string
  description: string
  children: ReactNode
}

const POINT_KEYS = ['auth.shell.pointReport', 'auth.shell.pointFollow', 'auth.shell.pointVote'] as const

/**
 * Frame for the login and register pages: the form in a card, beside the same
 * Patan Durbar Square photograph as the homepage, carrying what an account is
 * for, on large screens.
 */
export function AuthShell({ title, description, children }: AuthShellProps) {
  const { t } = useTranslation()

  return (
    <div className="mx-auto max-w-5xl px-gutter-md py-10 sm:px-page-margin lg:py-16">
      <div className="grid overflow-hidden rounded-lg border border-line bg-surface lg:min-h-[540px] lg:grid-cols-[5fr_6fr]">
        <aside className="relative isolate hidden flex-col justify-end bg-teal-deep p-gutter-xl text-white lg:flex" aria-label={t('auth.shell.label')}>
          {/* Decorative here: the homepage hero describes the same photo. */}
          <img src={photo} alt="" width={1280} height={853} className="absolute inset-0 -z-10 h-full w-full object-cover object-[35%_60%]" />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(8,32,35,0.94)_0%,rgba(8,32,35,0.7)_45%,rgba(8,32,35,0.15)_100%)]"
          />
          <div className="flex flex-col gap-gutter-md">
            <p className="font-serif text-title-lg text-balance">{t('auth.shell.heading')}</p>
            <ul className="flex flex-col gap-gutter-sm">
              {POINT_KEYS.map((key) => (
                <li key={key} className="flex items-start gap-gutter-sm text-label-lg font-normal text-white/90">
                  <CircleCheck size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-white" />
                  {t(key)}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <div className="flex flex-col justify-center px-gutter-md py-gutter-xl sm:px-12 sm:py-12">
          <div className="mx-auto flex w-full max-w-md flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-sm">
              <h1 className="text-headline-lg text-teal">{title}</h1>
              <p className="text-body-md text-pretty text-muted">{description}</p>
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
