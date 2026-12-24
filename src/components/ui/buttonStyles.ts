/** Shared classes for buttons and text links, so every action looks the same. */

export type ButtonVariant = 'primary' | 'secondary'
export type ButtonSize = 'md' | 'sm'

const VARIANTS: Record<ButtonVariant, string> = {
  // The main action on a screen.
  primary: 'bg-brick text-white hover:bg-brick-deep',
  secondary: 'border border-teal/40 bg-surface text-teal hover:border-teal',
}

const SIZES: Record<ButtonSize, string> = {
  // Same 44px height as the form fields, so a field and its button line up.
  md: 'min-h-11 px-5 text-label-lg',
  sm: 'min-h-10 px-3.5 text-label-sm',
}

/** Classes for a button or a link styled as one. */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md'): string {
  return `inline-flex items-center justify-center gap-gutter-sm rounded-sm font-semibold transition-colors duration-150 disabled:cursor-wait disabled:opacity-75 ${VARIANTS[variant]} ${SIZES[size]}`
}

/** Classes for an inline text link: teal text with a soft teal underline. */
export const textLinkClass = 'font-semibold text-teal underline decoration-teal-soft decoration-2 underline-offset-4 transition-colors duration-150 hover:decoration-teal'
