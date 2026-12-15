import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CheckCircleIcon, KeyIcon, NoSymbolIcon } from '@heroicons/react/20/solid'
import type { TeamMember, UserUpdateInput } from '../../../api/admin'
import { roleLabels, type UserRole } from '../../../api/auth'
import { useAuth, useCurrentUser } from '../../../auth/AuthProvider'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { DetailList } from '../../../components/ui/DetailList'
import { Input } from '../../../components/ui/Input'
import { Notice } from '../../../components/ui/Notice'
import { Select } from '../../../components/ui/Select'
import { formatDateTime } from '../../../lib/dates'
import { adminHref } from '../../../nav'
import { AdminCard } from '../components/AdminCard'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { AdminResource } from '../components/AdminResource'
import { useFlash } from '../flash'
import { useAdminAction } from '../useAdminAction'
import { useAdminResource } from '../useAdminResource'
import { BackLink } from './BackLink'
import { NewPasswordField } from './NewPasswordField'
import { nameError, NAME_MAX, passwordError, roleDescriptions, roleOptions, userErrorsFromApi } from './userForm'
import { UserNotFound } from './UserNotFound'
import { usersHref } from './userRoutes'

/**
 * `#/admin/sprava/{id}` – one team account: name and role, access (active, 2FA, last login) and a
 * new password. The backend has no single-account call, so the page reads the (small) team list.
 */
export function UserDetailPage({ id }: { id: number }) {
  const users = useAdminResource((api, signal) => api.listUsers({ signal }), [], { keepPreviousData: true })
  return (
    <>
      <BackLink href={usersHref}>Späť na používateľov</BackLink>
      <div className="mt-2">
        <AdminResource resource={users} loadingTitle="Načítavam účet…" errorTitle="Účet sa nepodarilo načítať">
          {list => {
            const account = list.find(item => item.id === id)
            return account ? <UserDetail account={account} onChanged={users.reload} /> : <UserNotFound />
          }}
        </AdminResource>
      </div>
    </>
  )
}

type Dialog = 'role' | 'deactivate' | 'activate' | 'password' | null

function UserDetail({ account, onChanged }: { account: TeamMember; onChanged: () => void }) {
  const me = useCurrentUser()
  const { updateUser } = useAuth()
  const self = account.id === me.id

  const [flash, setFlash] = useFlash()
  const flashRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (flash) flashRef.current?.focus()
  }, [flash])

  const [name, setName] = useState(account.name)
  const [role, setRole] = useState<UserRole>(account.role)
  const [dataError, setDataError] = useState<string | undefined>()
  const [dataMessage, setDataMessage] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [passwordFieldError, setPasswordFieldError] = useState<string | undefined>()
  const [dialog, setDialog] = useState<Dialog>(null)

  const update = useAdminAction((api, input: UserUpdateInput) => api.updateUser(account.id, input))
  const failure = update.error ? userErrorsFromApi(update.error).message : null

  const save = async (input: UserUpdateInput, message: string) => {
    const saved = await update.run(input)
    if (!saved) return false
    setDialog(null)
    if (self) updateUser(saved) // the name in the side menu
    setFlash(message)
    onChanged()
    return true
  }

  const open = (which: Exclude<Dialog, null>) => {
    update.reset()
    setFlash(null)
    setDialog(which)
  }

  const submitData = async (event: FormEvent) => {
    event.preventDefault()
    setDataMessage(null)
    setFlash(null)
    const problem = nameError(name)
    setDataError(problem)
    if (problem) return
    const input: UserUpdateInput = {}
    if (name.trim() !== account.name) input.name = name.trim()
    if (role !== account.role) input.role = role
    if (!input.name && !input.role) return setDataMessage('Žiadne zmeny na uloženie.')
    if (input.role) return open('role')
    update.reset()
    await save(input, 'Meno je zmenené.')
  }

  const confirmRole = () => {
    const input: UserUpdateInput = { role }
    if (name.trim() !== account.name) input.name = name.trim()
    void save(input, `Rola je zmenená na ${roleLabels[role]}. Platí od nasledujúcej akcie, bez nového prihlásenia.`)
  }

  const submitPassword = (event: FormEvent) => {
    event.preventDefault()
    setFlash(null)
    const problem = passwordError(password)
    setPasswordFieldError(problem)
    if (!problem) open('password')
  }
  const confirmPassword = async () => {
    if (await save({ password }, 'Nové heslo je nastavené a účet je odhlásený zo všetkých zariadení. Odovzdaj heslo osobne alebo iným kanálom ako e-mail s adresou účtu.')) {
      setPassword('')
    }
  }

  const adminWithout2fa = account.role === 'admin' && !account.totp_enabled

  return (
    <>
      <AdminPageTitle
        title={
          <>
            {account.name}
            {self && <span className="font-normal text-muted"> (ty)</span>}
          </>
        }
      >
        <span className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral">{roleLabels[account.role]}</Badge>
          {account.is_active ? <Badge>Aktívny</Badge> : <Badge tone="danger">Deaktivovaný</Badge>}
          <span className="break-all">{account.email}</span>
        </span>
      </AdminPageTitle>

      {flash && (
        <div ref={flashRef} tabIndex={-1} className="mt-5 rounded-2xl outline-none">
          <Notice tone="success" role="status">
            {flash}
          </Notice>
        </div>
      )}

      <div className="mt-8 grid gap-4 lg:grid-cols-2 lg:items-start">
        <AdminCard title="Údaje a rola">
          <form onSubmit={submitData} noValidate className="flex flex-col gap-5">
            <DetailList items={[{ label: 'E-mail', value: account.email, breakAll: true }]} />
            <p className="-mt-3 text-[13px] text-muted">E-mail slúži na prihlásenie a nedá sa zmeniť.</p>
            <Input
              label="Meno a priezvisko"
              name="name"
              autoComplete="off"
              value={name}
              onChange={event => {
                setName(event.target.value)
                setDataError(undefined)
              }}
              maxLength={NAME_MAX}
              error={dataError}
            />
            <Select
              label="Rola"
              name="role"
              options={roleOptions}
              value={role}
              onChange={setRole}
              disabled={self}
              hint={self ? 'Vlastnú rolu si zmeniť nemôžeš. Môže ju zmeniť iný administrátor.' : roleDescriptions[role]}
            />
            {(dataMessage || (dialog === null && failure)) && (
              <Notice tone={dataMessage ? 'info' : 'error'} role={dataMessage ? 'status' : 'alert'}>
                {dataMessage ?? failure}
              </Notice>
            )}
            <div>
              <Button type="submit" size="sm" loading={update.busy && dialog === null}>
                Uložiť zmeny
              </Button>
            </div>
          </form>
        </AdminCard>

        <div className="flex flex-col gap-4">
          <AdminCard title="Prístup">
            <DetailList
              items={[
                { label: 'Stav', value: account.is_active ? 'Aktívny' : 'Deaktivovaný – nedá sa s ním prihlásiť' },
                { label: '2FA', value: account.totp_enabled ? 'Zapnutá' : 'Vypnutá' },
                { label: 'Posledné prihlásenie', value: formatDateTime(account.last_login_at, 'Zatiaľ nikdy') },
              ]}
            />
            {adminWithout2fa ? (
              <Notice tone="warning" className="mt-4">
                Administrátor bez 2FA sa k redakčným dátam nedostane. Zapne si ju sám pri najbližšom prihlásení.
              </Notice>
            ) : (
              !account.totp_enabled && <p className="mt-4 text-sm text-muted">2FA si každý zapína sám v časti Môj účet. Pre túto rolu nie je povinná.</p>
            )}
            <p className="mt-2 text-sm text-muted">Ak niekto stratí zariadenie s 2FA, ozvi sa technickému správcovi. Reset 2FA tu zatiaľ nie je.</p>

            <div className="mt-5">
              {self ? (
                <p className="text-sm text-muted">Vlastný účet si deaktivovať nemôžeš.</p>
              ) : account.is_active ? (
                <Button variant="outline" size="sm" leftIcon={<NoSymbolIcon />} onClick={() => open('deactivate')}>
                  Deaktivovať účet
                </Button>
              ) : (
                <Button variant="outline" size="sm" leftIcon={<CheckCircleIcon />} onClick={() => open('activate')}>
                  Aktivovať účet
                </Button>
              )}
            </div>
          </AdminCard>

          <AdminCard title="Nové heslo">
            {self ? (
              <p className="text-[15px] text-muted">
                Svoje heslo si zmeníš v časti{' '}
                <a href={adminHref('account')} className="font-semibold text-brand underline underline-offset-4">
                  Môj účet
                </a>{' '}
                zadaním súčasného hesla.
              </p>
            ) : (
              <form onSubmit={submitPassword} noValidate>
                <p className="mb-4 text-sm text-muted">Napr. keď niekto heslo zabudne alebo má účet zablokovaný po neúspešných pokusoch o prihlásenie.</p>
                <NewPasswordField
                  label="Nové heslo"
                  name="password"
                  value={password}
                  onChange={value => {
                    setPassword(value)
                    setPasswordFieldError(undefined)
                  }}
                  error={passwordFieldError}
                />
                <Button type="submit" size="sm" leftIcon={<KeyIcon />} className="mt-2">
                  Nastaviť nové heslo
                </Button>
              </form>
            )}
          </AdminCard>
        </div>
      </div>

      <ConfirmDialog
        open={dialog === 'role'}
        onClose={() => setDialog(null)}
        title="Zmeniť rolu?"
        message={
          <>
            <p>
              {account.name} bude mať rolu <strong className="text-ink">{roleLabels[role]}</strong>. {roleDescriptions[role]}
            </p>
            {account.role === 'admin' && <p className="mt-2">Stratí prístup k správe používateľov.</p>}
            {role === 'admin' && !account.totp_enabled && <p className="mt-2">Kým si nezapne 2FA, k redakčným dátam sa nedostane.</p>}
            <p className="mt-2">Zmena platí hneď, bez nového prihlásenia.</p>
          </>
        }
        confirmLabel="Zmeniť rolu"
        onConfirm={confirmRole}
        busy={update.busy}
        error={failure}
      />
      <ConfirmDialog
        open={dialog === 'deactivate'}
        onClose={() => setDialog(null)}
        title="Deaktivovať účet?"
        message={`Účet ${account.name} sa hneď odhlási zo všetkých zariadení a prihlásiť sa s ním nebude dať. Záznamy v auditnej stope zostanú. Účet môžeš neskôr znova aktivovať.`}
        confirmLabel="Deaktivovať"
        onConfirm={() => void save({ is_active: false }, 'Účet je deaktivovaný a odhlásený zo všetkých zariadení.')}
        busy={update.busy}
        error={failure}
      />
      <ConfirmDialog
        open={dialog === 'activate'}
        onClose={() => setDialog(null)}
        title="Aktivovať účet?"
        message={`S účtom ${account.name} sa bude dať znova prihlásiť doterajším heslom. Ak ho nepozná, nastav nové heslo.`}
        confirmLabel="Aktivovať"
        onConfirm={() => void save({ is_active: true }, 'Účet je znova aktívny.')}
        busy={update.busy}
        error={failure}
      />
      <ConfirmDialog
        open={dialog === 'password'}
        onClose={() => setDialog(null)}
        title="Nastaviť nové heslo?"
        message={
          <>
            <p>
              Účet {account.name} sa hneď odhlási zo všetkých zariadení a prihlásiť sa bude dať len novým heslom. Ak bol zablokovaný po neúspešných pokusoch o prihlásenie,
              odblokuje sa.
            </p>
            {!account.is_active && <p className="mt-2">Účet zostane deaktivovaný.</p>}
            <p className="mt-2">Heslo si pred potvrdením skopíruj, po uložení sa už nezobrazí.</p>
          </>
        }
        confirmLabel="Nastaviť heslo"
        onConfirm={() => void confirmPassword()}
        busy={update.busy}
        error={failure}
      />
    </>
  )
}
