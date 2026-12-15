import { useState } from 'react'
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/20/solid'
import { IconButton } from './IconButton'
import { Input, type InputProps } from './Input'

export type PasswordInputProps = Omit<InputProps, 'type' | 'trailing'> & {
  /** Shown as text? Leave out to let the eye button decide; pass it (with `onVisibleChange`) to control it, e.g. to show a generated password. */
  visible?: boolean
  onVisibleChange?: (visible: boolean) => void
}

/** Password field with a "show / hide" eye button at its end. */
export function PasswordInput({ visible: controlled, onVisibleChange, ...props }: PasswordInputProps) {
  const [own, setOwn] = useState(false)
  const visible = controlled ?? own
  const toggle = () => {
    setOwn(!visible)
    onVisibleChange?.(!visible)
  }
  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <IconButton variant="ghost" label={visible ? 'Skryť heslo' : 'Zobraziť heslo'} icon={visible ? <EyeSlashIcon /> : <EyeIcon />} aria-pressed={visible} onClick={toggle} />
      }
    />
  )
}
