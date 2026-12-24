import { CircleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

export interface ErrorMessageProps {
  children: ReactNode
  id?: string
  /** `alert` announces the message as soon as it appears. */
  role?: 'alert'
  /** `sm` under a form field, `md` in place of a section's content. */
  size?: 'sm' | 'md'
  /** `inverse` on a dark background or photo. */
  tone?: 'default' | 'inverse'
  className?: string
}

/**
 * An error message in wine red with a warning icon, so an error never relies
 * on colour alone and never looks like the brick red of the main buttons.
 */
export function ErrorMessage({ children, id, role, size = 'sm', tone = 'default', className = '' }: ErrorMessageProps) {
  return (
    <p
      id={id}
      role={role}
      className={`flex items-start gap-1.5 ${size === 'sm' ? 'text-label-sm' : 'text-body-md'} ${tone === 'inverse' ? 'text-wine-light' : 'text-wine'} ${className}`}
    >
      <CircleAlert size={size === 'sm' ? 16 : 20} aria-hidden="true" className={`shrink-0 ${size === 'sm' ? 'mt-0.5' : 'mt-[3px]'}`} />
      <span>{children}</span>
    </p>
  )
}
