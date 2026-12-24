import { CircleAlert, CircleCheck } from 'lucide-react'
import type { ReactNode, Ref } from 'react'

interface FormAlertProps {
  tone: 'error' | 'success'
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

/**
 * Message box for a whole form. Errors use role="alert" so they are read out
 * as soon as they appear; success messages use the politer role="status".
 */
export function FormAlert({ tone, children, ref }: FormAlertProps) {
  const isError = tone === 'error'
  const Icon = isError ? CircleAlert : CircleCheck

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role={isError ? 'alert' : 'status'}
      className={`flex gap-gutter-sm rounded-base border px-gutter-md py-3 text-body-md focus:outline-none ${
        isError ? 'border-terracotta/40 bg-terracotta-tint text-main-text' : 'border-muted-sage/50 bg-sage-tint text-sage-deep'
      }`}
    >
      <Icon size={20} aria-hidden="true" className={`mt-0.5 shrink-0 ${isError ? 'text-terracotta-deep' : 'text-sage-deep'}`} />
      <div className="flex flex-col gap-gutter-sm">{children}</div>
    </div>
  )
}
