import { useState, type FormEvent } from 'react'

import { PlusIcon } from '@heroicons/react/20/solid'

import type { EvidenceCreateInput } from '../../../api/admin'
import type {
    DocumentOut,
    EvidenceRole,
} from '../../../api/types'
import { isApiError } from '../../../api/errors'

import { Button, ButtonLink } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Notice } from '../../../components/ui/Notice'
import { Select } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'

import type { ApiResource } from '../../../hooks/useApiResource'
import { documentKindLabels } from '../../../lib/promiseDetail'

import { AdminResource } from '../components/AdminResource'
import { useAdminAction } from '../useAdminAction'

import { documentsHref } from '../documents/documentRoutes'

type AddEvidenceFormProps = {
    promiseId: number
    documents: ApiResource<DocumentOut[]>
    onAdded: () => void
    onRefresh: () => void
}

const roleOptions = [
    {
        value: 'zdroj',
        label: 'Zdroj sľubu',
    },
    {
        value: 'podklad',
        label: 'Podklad verdiktu',
    },
] as const

function normalizeSearch(value: string): string {
    return value
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLocaleLowerCase('sk-SK')
        .trim()
}

export function AddEvidenceForm({
                                    promiseId,
                                    documents,
                                    onAdded,
                                    onRefresh,
                                }: AddEvidenceFormProps) {
    const [open, setOpen] = useState(false)
    const [search, setSearch] = useState('')
    const [documentId, setDocumentId] = useState('')
    const [role, setRole] =
        useState<EvidenceRole>('podklad')

    const [quote, setQuote] = useState('')
    const [page, setPage] = useState('')
    const [validation, setValidation] = useState('')

    const save = useAdminAction(
        (api, input: EvidenceCreateInput) =>
            api.addEvidence(promiseId, input),
    )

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

    function resetForm() {
        setOpen(false)
        setSearch('')
        setDocumentId('')
        setRole('podklad')
        setQuote('')
        setPage('')
        setValidation('')
        save.reset()
    }

    function closeForm() {
        if (save.busy) return

        if (uncertain) {
            onRefresh()
        }

        resetForm()
    }

    async function submit(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault()

        if (save.busy || uncertain) return

        const selectedId = Number(documentId)

        const document = documents.data?.find(
            item => item.id === selectedId,
        )

        if (!document) {
            setValidation('Vyber existujúci dokument.')
            return
        }

        const text = quote.trim()

        if (!text) {
            setValidation('Zadaj citáciu z dokumentu.')
            return
        }

        const pageText = page.trim()

        const pageNumber = pageText
            ? Number(pageText)
            : null

        if (
            pageNumber !== null &&
            (
                !/^\d+$/.test(pageText) ||
                !Number.isSafeInteger(pageNumber) ||
                pageNumber < 1 ||
                pageNumber > 2147483647
            )
        ) {
            setValidation(
                'Strana musí byť platné celé číslo od 1.',
            )
            return
        }

        setValidation('')

        const result = await save.run({
            document_id: document.id,
            role,
            quote: text,
            page: pageNumber,
        })

        if (result) {
            resetForm()
            onAdded()
        }
    }

    if (!open) {
        return (
            <Button
                size="sm"
                leftIcon={<PlusIcon />}
                className="mt-4"
                onClick={() => setOpen(true)}
            >
                Pridať dôkaz
            </Button>
        )
    }

    return (
        <div className="mt-5 border-t border-line pt-5">
            <h3 className="mb-4 text-lg font-bold">
                Nový dôkaz
            </h3>

            <AdminResource
                resource={documents}
                loadingTitle="Načítavam dokumenty…"
                errorTitle="Dokumenty sa nepodarilo načítať"
            >
                {rows => {
                    if (rows.length === 0) {
                        return (
                            <div className="flex flex-col gap-3">
                                <Notice tone="info">
                                    Najprv pridaj dokument
                                    do evidencie dokumentov.
                                </Notice>

                                <ButtonLink
                                    href={documentsHref}
                                    size="sm"
                                    variant="outline"
                                >
                                    Prejsť na dokumenty
                                </ButtonLink>
                            </div>
                        )
                    }

                    const query = normalizeSearch(search)

                    const filtered = rows.filter(document =>
                        String(document.id) === documentId ||
                        normalizeSearch(
                            `${document.title} ${
                                documentKindLabels[document.kind]
                            }`,
                        ).includes(query),
                    )

                    const documentOptions = [
                        {
                            value: '',
                            label: 'Vyber dokument',
                        },
                        ...filtered.map(document => ({
                            value: String(document.id),
                            label: `${document.title} (${documentKindLabels[document.kind]}, #${document.id})`,
                        })),
                    ]

                    return (
                        <form
                            noValidate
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
                                className="grid gap-4"
                            >
                                <Input
                                    label="Vyhľadať dokument"
                                    value={search}
                                    onChange={event =>
                                        setSearch(
                                            event.target.value,
                                        )
                                    }
                                    placeholder="Názov alebo typ dokumentu"
                                    autoFocus
                                />

                                <Select
                                    label="Dokument"
                                    options={documentOptions}
                                    value={documentId}
                                    onChange={setDocumentId}
                                    required
                                />

                                {filtered.length === 0 && (
                                    <p className="text-sm text-muted">
                                        Neboli nájdené žiadne dokumenty.
                                    </p>
                                )}

                                <Select<EvidenceRole>
                                    label="Úloha dôkazu"
                                    options={roleOptions}
                                    value={role}
                                    onChange={setRole}
                                />

                                <Textarea
                                    label="Citácia"
                                    value={quote}
                                    onChange={event =>
                                        setQuote(
                                            event.target.value,
                                        )
                                    }
                                    rows={4}
                                    required
                                />

                                <Input
                                    label="Číslo strany"
                                    optional
                                    inputMode="numeric"
                                    value={page}
                                    onChange={event =>
                                        setPage(
                                            event.target.value,
                                        )
                                    }
                                    hint="Ak dokument nemá strany, pole nechaj prázdne."
                                />
                            </fieldset>

                            {(validation || save.message) && (
                                <Notice
                                    tone="error"
                                    role="alert"
                                    className="mt-4"
                                >
                                    {uncertain
                                        ? 'Uloženie sa nepodarilo potvrdiť. Pred ďalším pokusom skontroluj zoznam dôkazov.'
                                        : validation || save.message}
                                </Notice>
                            )}

                            <div className="mt-5 flex flex-wrap gap-3">
                                <Button
                                    type="submit"
                                    size="sm"
                                    loading={save.busy}
                                    disabled={uncertain}
                                >
                                    Uložiť dôkaz
                                </Button>

                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={save.busy}
                                    onClick={closeForm}
                                >
                                    {uncertain
                                        ? 'Skontrolovať dôkazy'
                                        : 'Zrušiť'}
                                </Button>
                            </div>
                        </form>
                    )
                }}
            </AdminResource>

            {(documents.status !== 'success' ||
                documents.data.length === 0) && (
                <Button
                    size="sm"
                    variant="outline"
                    className="mt-4"
                    onClick={closeForm}
                >
                    Zrušiť
                </Button>
            )}
        </div>
    )
}