import { ChevronDown } from 'lucide-react'
import { useId, type ReactNode, type Ref, type SelectHTMLAttributes } from 'react'

import { inputClass } from './TextField'
import { ErrorMessage } from './ErrorMessage'

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> {
  label: string
  name: string
  /** Shown below the list and announced with it. */
  hint?: string
  /** Shown in place of the hint; marks the list as invalid. */
  error?: string
  children: ReactNode
  ref?: Ref<HTMLSelectElement>
  /** `inverse` for a list placed on a dark background or photo. */
  tone?: 'default' | 'inverse'
}

const TONES = {
  default: { label: 'text-ink', disabled: 'disabled:bg-subtle disabled:text-muted', hint: 'text-muted' },
  inverse: { label: 'text-white', disabled: 'disabled:bg-white/80 disabled:text-muted', hint: 'text-white/85' },
}

/** Labelled drop-down list, styled and linked to its messages like `TextField`. */
export function SelectField({ label, name, hint, error, children, id, ref, tone = 'default', ...selectProps }: SelectFieldProps) {
  const colours = TONES[tone]
  const generatedId = useId()
  const selectId = id ?? `${name}-${generatedId}`
  const messageId = `${selectId}-message`
  const message = error ?? hint

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={selectId} className={`text-label-lg ${colours.label}`}>{label}</label>
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={`${inputClass} cursor-pointer appearance-none pr-10 disabled:cursor-not-allowed ${colours.disabled} ${error ? 'border-wine' : 'border-line-strong'}`}
          {...selectProps}
        >
          {children}
        </select>
        <ChevronDown size={20} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
      </div>
      {error && <ErrorMessage id={messageId} tone={tone}>{error}</ErrorMessage>}
      {!error && hint && (
        <p id={messageId} className={`text-label-sm ${colours.hint}`}>
          {hint}
        </p>
      )}
    </div>
  )
}
