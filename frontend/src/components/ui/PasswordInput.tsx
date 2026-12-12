import { useState } from 'react'
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/20/solid'
import { Input, type InputProps } from './Input'

export type PasswordInputProps = Omit<InputProps, 'type' | 'trailing'>

/** Password field with a "show / hide" eye button at its end. */
export function PasswordInput(props: PasswordInputProps) {
  const [visible, setVisible] = useState(false)
  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setVisible(value => !value)}
          aria-label={visible ? 'Skryť heslo' : 'Zobraziť heslo'}
          aria-pressed={visible}
          className="grid size-10 place-items-center rounded-xl text-muted transition hover:bg-paper hover:text-ink"
        >
          {visible ? <EyeSlashIcon aria-hidden="true" className="size-5" /> : <EyeIcon aria-hidden="true" className="size-5" />}
        </button>
      }
    />
  )
}
