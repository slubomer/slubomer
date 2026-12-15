import { useState } from 'react'
import { ClipboardDocumentIcon, SparklesIcon } from '@heroicons/react/20/solid'
import { PASSWORD_MIN_LENGTH } from '../../../api/auth'
import { Button } from '../../../components/ui/Button'
import { PasswordInput } from '../../../components/ui/PasswordInput'
import { generatePassword, PASSWORD_MAX } from './userForm'

type NewPasswordFieldProps = {
  label: string
  name: string
  value: string
  onChange: (value: string) => void
  error?: string
}

/**
 * A password the admin sets for someone else: typed in, or generated and shown so it can be
 * copied and handed over. The person can change it later in Môj účet.
 */
export function NewPasswordField({ label, name, value, onChange, error }: NewPasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')

  const generate = () => {
    onChange(generatePassword())
    setVisible(true)
    setCopyStatus('Heslo je vygenerované a zobrazené.')
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopyStatus('Heslo je skopírované.')
    } catch {
      // No clipboard (an older browser or a blocked permission): it can still be selected and copied by hand.
      setVisible(true)
      setCopyStatus('Heslo sa nepodarilo skopírovať. Označ ho v poli a skopíruj ručne.')
    }
  }

  return (
    <div>
      <PasswordInput
        label={label}
        name={name}
        autoComplete="new-password"
        spellCheck={false}
        hint={`Aspoň ${PASSWORD_MIN_LENGTH} znakov. Dlhé heslo je lepšie ako zložité.`}
        value={value}
        onChange={event => {
          onChange(event.target.value)
          setCopyStatus('')
        }}
        maxLength={PASSWORD_MAX}
        visible={visible}
        onVisibleChange={setVisible}
        error={error}
        inputClassName="font-mono"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" leftIcon={<SparklesIcon />} onClick={generate}>
          Vygenerovať heslo
        </Button>
        <Button variant="outline" size="sm" leftIcon={<ClipboardDocumentIcon />} onClick={copy} disabled={!value}>
          Kopírovať heslo
        </Button>
      </div>
      <p role="status" className="mt-2 min-h-5 text-[13px] text-muted">
        {copyStatus}
      </p>
    </div>
  )
}
