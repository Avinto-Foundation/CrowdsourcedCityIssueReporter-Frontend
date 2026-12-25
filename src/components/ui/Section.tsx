import type { ReactNode } from 'react'

interface SectionProps {
  id: string
  heading: string
  description?: string
  /** A link or control shown beside the heading on wider screens. */
  action?: ReactNode
  tone?: 'paper' | 'surface'
  children: ReactNode
}

/**
 * A homepage section: heading, optional description and action, then content.
 * Every section uses the same width, spacing and heading style. Sections
 * alternate white and paper backgrounds, which is enough to separate them,
 * so they have no border lines and only moderate padding.
 */
export function Section({ id, heading, description, action, tone = 'paper', children }: SectionProps) {
  const headingId = `${id}-heading`

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={`scroll-mt-20 py-10 sm:py-14 ${tone === 'surface' ? 'bg-surface' : 'bg-paper'}`}
    >
      <div className="mx-auto max-w-7xl px-gutter-md sm:px-page-margin">
        <div className="mb-gutter-xl flex flex-col justify-between gap-gutter-md md:flex-row md:items-end">
          <div className="flex max-w-2xl flex-col gap-gutter-sm">
            <h2 id={headingId} className="text-headline-lg text-balance text-teal">{heading}</h2>
            {description && <p className="text-body-md text-pretty text-muted">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
        {children}
      </div>
    </section>
  )
}
