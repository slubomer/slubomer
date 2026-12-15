import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { UserRole } from '../../../api/auth'
import { Button, ButtonLink } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Notice } from '../../../components/ui/Notice'
import { Select, type SelectOption } from '../../../components/ui/Select'
import { navigate } from '../../../nav'
import { AdminCard } from '../components/AdminCard'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { setFlash } from '../flash'
import { useAdminAction } from '../useAdminAction'
import { BackLink } from './BackLink'
import { NewPasswordField } from './NewPasswordField'
import { emptyNewUser, NAME_MAX, roleDescriptions, roleOptions, userErrorsFromApi, validateNewUser, type NewUserErrors, type NewUserValues } from './userForm'
import { userHref, usersHref } from './userRoutes'

const fieldOrder: (keyof NewUserValues)[] = ['name', 'email', 'role', 'password']

const pickRole: SelectOption<UserRole | ''>[] = [{ value: '', label: 'Vyber rolu' }, ...roleOptions]

/** `#/admin/sprava/novy` – a new team account. The admin sets the first password; 2FA the person sets up after logging in. */
export function NewUserPage() {
  const [values, setValues] = useState<NewUserValues>(emptyNewUser)
  const [errors, setErrors] = useState<NewUserErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const messageRef = useRef<HTMLDivElement>(null)
  const create = useAdminAction((api, input: NewUserValues & { role: UserRole }) =>
    api.createUser({ name: input.name.trim(), email: input.email.trim().toLowerCase(), role: input.role, password: input.password }),
  )

  useEffect(() => {
    if (!create.error) return
    const mapped = userErrorsFromApi(create.error)
    setErrors(mapped.fields)
    setMessage(mapped.message)
  }, [create.error])
  useEffect(() => {
    if (message) messageRef.current?.focus()
  }, [message])

  const set = <K extends keyof NewUserValues>(key: K, value: NewUserValues[K]) => {
    setValues(current => ({ ...current, [key]: value }))
    if (errors[key]) setErrors(current => ({ ...current, [key]: undefined }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setMessage(null)
    const found = validateNewUser(values)
    setErrors(found)
    const first = fieldOrder.find(key => found[key])
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
      return
    }
    const created = await create.run({ ...values, role: values.role as UserRole })
    if (created) {
      setFlash(
        `Účet ${created.name} je vytvorený. Odovzdaj heslo osobne alebo iným kanálom ako e-mail s adresou účtu. ` +
          (created.role === 'admin'
            ? 'Administrátor sa do redakcie dostane až po zapnutí 2FA pri prvom prihlásení.'
            : '2FA si môže zapnúť po prihlásení v časti Môj účet.'),
      )
      navigate(userHref(created.id), { replace: true })
    }
  }

  return (
    <>
      <BackLink href={usersHref}>Späť na používateľov</BackLink>
      <div className="mt-2">
        <AdminPageTitle title="Nový používateľ">Účet sa dá neskôr deaktivovať, zmazať sa nedá.</AdminPageTitle>
      </div>

      <form ref={formRef} onSubmit={submit} noValidate className="mt-8 flex max-w-[640px] flex-col gap-4">
        <AdminCard title="Údaje účtu">
          <div className="flex flex-col gap-5">
            <Input label="Meno a priezvisko" name="name" autoComplete="off" value={values.name} onChange={event => set('name', event.target.value)} maxLength={NAME_MAX} error={errors.name} />
            <Input
              label="E-mail"
              name="email"
              type="email"
              autoComplete="off"
              spellCheck={false}
              hint="Slúži na prihlásenie. Neskôr sa nedá zmeniť."
              value={values.email}
              onChange={event => set('email', event.target.value)}
              error={errors.email}
            />
            <Select
              label="Rola"
              name="role"
              options={pickRole}
              value={values.role}
              onChange={value => set('role', value)}
              hint={values.role ? roleDescriptions[values.role] : 'Určuje, čo môže v redakcii robiť.'}
              error={errors.role}
            />
          </div>
        </AdminCard>

        <AdminCard title="Prvé heslo">
          <NewPasswordField label="Heslo" name="password" value={values.password} onChange={value => set('password', value)} error={errors.password} />
        </AdminCard>

        {message && (
          <div ref={messageRef} tabIndex={-1} className="rounded-2xl outline-none">
            <Notice tone="error" role="alert">
              {message}
            </Notice>
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <ButtonLink href={usersHref} variant="outline" size="sm">
            Zrušiť
          </ButtonLink>
          <Button type="submit" size="sm" loading={create.busy}>
            Vytvoriť účet
          </Button>
        </div>
      </form>
    </>
  )
}
