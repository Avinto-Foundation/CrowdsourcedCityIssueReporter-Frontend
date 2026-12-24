import type { ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'

import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonStyles'

interface ButtonLinkProps extends Omit<LinkProps, 'className'> {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
  children: ReactNode
}

/** A link that looks like a button, for actions that open another page. */
export function ButtonLink({ variant = 'primary', size = 'md', className = '', children, ...linkProps }: ButtonLinkProps) {
  return (
    <Link {...linkProps} className={`${buttonClass(variant, size)} ${className}`}>
      {children}
    </Link>
  )
}
