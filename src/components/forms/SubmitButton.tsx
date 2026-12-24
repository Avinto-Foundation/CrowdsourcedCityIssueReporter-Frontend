import { LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { buttonClass } from '../ui/buttonStyles'

interface SubmitButtonProps {
  busy: boolean
  /** Label shown while the form is being sent. */
  busyLabel: string
  children: ReactNode
}

/** Full-width primary button that shows progress while the form is sent. */
export function SubmitButton({ busy, busyLabel, children }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={busy}
      className={`${buttonClass()} w-full`}
    >
      {busy && <LoaderCircle size={18} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
      {busy ? busyLabel : children}
    </button>
  )
}
