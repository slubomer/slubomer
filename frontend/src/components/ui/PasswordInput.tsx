import { useState } from 'react'
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/20/solid'
import { IconButton } from './IconButton'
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
        <IconButton
          variant="ghost"
          label={visible ? 'Skryť heslo' : 'Zobraziť heslo'}
          icon={visible ? <EyeSlashIcon /> : <EyeIcon />}
          aria-pressed={visible}
          onClick={() => setVisible(value => !value)}
        />
      }
    />
  )
}
