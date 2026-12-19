import { useState, type FormEvent } from 'react'

import type { DocumentCreateInput } from '../../../api/admin'
import type { DocumentKind } from '../../../api/types'
import { isApiError } from '../../../api/errors'

import { useCurrentUser } from '../../../auth/AuthProvider'
import { documentKindLabels } from '../../../lib/promiseDetail'
import { navigate } from '../../../nav'

import { canAccess, EDITOR_ROLES } from '../adminAccess'
import { useAdminAction } from '../useAdminAction'

import { AdminPageTitle } from '../components/AdminPageTitle'
import { NoAccessState } from '../components/NoAccessState'

import {
    documentHref,
    documentsHref,
    documentsRoute,
} from './documentRoutes'

import { safeDocumentUrl } from './documentUtils'

const fieldClass =
    'mt-1 block min-h-11 w-full rounded-xl border border-current/30 bg-transparent px-3 font-normal'

export function NewDocumentPage() {
    const user = useCurrentUser()

    const [validation, setValidation] = useState('')

    const save = useAdminAction(
        (api, input: DocumentCreateInput) =>
            api.createDocument(input),
    )

    if (!canAccess(user, EDITOR_ROLES)) {
        return <NoAccessState />
    }

    const error = save.error

    const uncertain =
        !!error &&
        !(
            isApiError(error) &&
            error.kind === 'http' &&
            error.status >= 400 &&
            error.status < 500 &&
            error.status !== 408
        )

    async function submit(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault()

        if (save.busy || uncertain) return

        const form = event.currentTarget
        const data = new window.FormData(form)

        const value = (name: string) =>
            String(data.get(name) ?? '').trim()

        const title = value('title')
        const kind = value('kind') as DocumentKind
        const source = value('url')
        const url = safeDocumentUrl(source)

        if (!title || Array.from(title).length > 300) {
            setValidation(
                'Zadaj názov dokumentu s najviac 300 znakmi.',
            )
            return
        }

        if (!Object.hasOwn(documentKindLabels, kind)) {
            setValidation('Vyber typ dokumentu.')
            return
        }

        if (source && (!url || url.length > 1000)) {
            setValidation(
                'Zadaj platnú HTTP alebo HTTPS adresu s najviac 1 000 znakmi.',
            )
            return
        }

        setValidation('')

        const created = await save.run({
            title,
            kind,
            url,
            published_at: value('date') || null,
        })

        if (
            created &&
            form.isConnected &&
            documentsRoute(window.location.hash).view === 'new'
        ) {
            navigate(
                documentHref(created.id),
                { replace: true },
            )
        }
    }

    return (
        <>
            <a
                href={documentsHref}
                className="mb-4 inline-block font-semibold text-brand hover:underline"
            >
                Späť na zoznam dokumentov
            </a>

            <AdminPageTitle title="Nový dokument" />

            <form
                className="mt-6 max-w-2xl"
                onSubmit={submit}
                onChange={() => {
                    setValidation('')

                    if (!uncertain) {
                        save.reset()
                    }
                }}
            >
                <fieldset
                    disabled={save.busy || uncertain}
                    className="grid gap-5 font-semibold"
                >
                    <label>
                        Názov dokumentu

                        <input
                            className={fieldClass}
                            name="title"
                            required
                        />
                    </label>

                    <label>
                        Typ dokumentu

                        <select
                            className={fieldClass}
                            name="kind"
                            required
                            defaultValue=""
                        >
                            <option value="" disabled>
                                Vyber typ
                            </option>

                            {Object.entries(documentKindLabels)
                                .map(([key, label]) => (
                                    <option
                                        key={key}
                                        value={key}
                                    >
                                        {label}
                                    </option>
                                ))}
                        </select>
                    </label>

                    <label>
                        URL zdroja (nepovinné)

                        <input
                            className={fieldClass}
                            type="url"
                            name="url"
                            placeholder="https://"
                        />
                    </label>

                    <label>
                        Dátum zverejnenia (nepovinné)

                        <input
                            className={fieldClass}
                            type="date"
                            name="date"
                            max="9999-12-31"
                        />
                    </label>

                    <button
                        className="min-h-11 rounded-xl bg-brand px-5 text-white disabled:opacity-60"
                        type="submit"
                    >
                        {save.busy
                            ? 'Ukladám…'
                            : 'Uložiť dokument'}
                    </button>
                </fieldset>

                {(validation || save.message) && (
                    <p
                        role="alert"
                        className="mt-4 font-semibold"
                    >
                        {uncertain
                            ? 'Uloženie sa nepodarilo potvrdiť. Pred ďalším pokusom skontroluj zoznam dokumentov.'
                            : validation || save.message}
                    </p>
                )}
            </form>
        </>
    )
}