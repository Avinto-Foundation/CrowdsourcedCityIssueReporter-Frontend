import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { TextField, type TextFieldProps } from './TextField'

/** Password input with a button to show or hide what has been typed. */
export function PasswordField(props: Omit<TextFieldProps, 'type' | 'trailing'>) {
  const { t } = useTranslation()
  const [visible, setVisible] = useState(false)

  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          aria-label={t('form.showPassword', { field: props.label })}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-base text-warm-taupe transition-colors duration-150 hover:bg-neutral-subtle hover:text-main-text"
        >
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      }
    />
  )
}
