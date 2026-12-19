import { useState, type FormEvent } from 'react'

import { TrashIcon } from '@heroicons/react/20/solid'

import type { EvidenceAdmin } from '../../../api/admin'
import { isApiError } from '../../../api/errors'

import { Button } from '../../../components/ui/Button'
import { Notice } from '../../../components/ui/Notice'
import { Sheet } from '../../../components/ui/Sheet'
import { Textarea } from '../../../components/ui/Textarea'

import { useAdminAction } from '../useAdminAction'

import { REASON_MIN, REASON_MAX } from './promiseForm'

type DeleteEvidenceActionProps = {
    promiseId: number
    evidence: EvidenceAdmin
    locked: boolean
    onOpen: () => void
    onDeleted: () => void
    onRefresh: () => void
}

export function DeleteEvidenceAction({
                                         promiseId,
                                         evidence,
                                         locked,
                                         onOpen,
                                         onDeleted,
                                         onRefresh,
                                     }: DeleteEvidenceActionProps) {
    const [open, setOpen] = useState(false)
    const [reason, setReason] = useState('')
    const [validation, setValidation] = useState('')

    const remove = useAdminAction(
        (api, text: string) =>
            api.deleteEvidence(
                promiseId,
                evidence.id,
                text,
            ),
    )

    const error = remove.error

    const uncertain =
        !!error &&
        !(
            isApiError(error) &&
            error.kind === 'http' &&
            error.status >= 400 &&
            error.status < 500 &&
            error.status !== 408
        )

    const stale =
        isApiError(error) &&
        error.kind === 'http' &&
        (error.status === 404 || error.status === 409)

    const blocked = locked || uncertain || stale

    function openDialog() {
        setReason('')
        setValidation('')
        remove.reset()
        onOpen()
        setOpen(true)
    }

    function closeDialog() {
        if (remove.busy) return

        setOpen(false)
        setReason('')
        setValidation('')
        remove.reset()

        if (uncertain || stale) {
            onRefresh()
        }
    }

    async function submit(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault()

        if (remove.busy || blocked) return

        const text = reason.trim()

        if (text.length < REASON_MIN) {
            setValidation(
                `Napíš dôvod odstránenia (aspoň ${REASON_MIN} znaky).`,
            )
            return
        }

        if (text.length > REASON_MAX) {
            setValidation(
                `Dôvod môže mať najviac ${REASON_MAX} znakov.`,
            )
            return
        }

        setValidation('')

        const result = await remove.run(text)

        if (result) {
            setOpen(false)
            setReason('')
            onDeleted()
        }
    }

    return (
        <>
            {locked ? (
                <p className="mt-3 text-sm text-muted">
                    Podklad publikovaného verdiktu
                    sa nedá odstrániť.
                </p>
            ) : (
                <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<TrashIcon />}
                    className="mt-3 text-coral-ink"
                    aria-label={`Odstrániť dôkaz č. ${evidence.id}: ${evidence.document.title}`}
                    onClick={openDialog}
                >
                    Odstrániť dôkaz
                </Button>
            )}

            <Sheet
                open={open}
                onClose={closeDialog}
                title="Odstrániť dôkaz?"
                initialFocus="[data-autofocus]"
                variant="dialog"
            >
                <form onSubmit={submit} noValidate>
                    <p className="text-[15px] text-muted">
                        Dôkaz bude odstránený zo sľubu.
                        Dôvod odstránenia sa zapíše
                        do auditnej stopy.
                    </p>

                    <div className="mt-4 rounded-2xl bg-paper p-4">
                        <p className="text-sm text-muted">
                            Dokument
                        </p>

                        <p className="mt-1 font-semibold">
                            {evidence.document.title}
                        </p>

                        {evidence.quote && (
                            <blockquote className="mt-2 line-clamp-3 text-sm italic">
                                „{evidence.quote}“
                            </blockquote>
                        )}

                        {evidence.page !== null && (
                            <p className="mt-2 text-sm text-muted">
                                Strana {evidence.page}
                            </p>
                        )}
                    </div>

                    <Textarea
                        className="mt-5"
                        label="Dôvod odstránenia"
                        value={reason}
                        onChange={event => {
                            setReason(event.target.value)
                            setValidation('')
                            remove.reset()
                        }}
                        error={validation || undefined}
                        maxLength={REASON_MAX}
                        showCount
                        rows={3}
                        required
                        disabled={remove.busy || blocked}
                        data-autofocus
                    />

                    {(remove.message || locked) && (
                        <Notice
                            tone="error"
                            role="alert"
                            className="mt-4"
                        >
                            {locked
                                ? 'Podklad publikovaného verdiktu sa nedá odstrániť.'
                                : uncertain
                                    ? 'Odstránenie sa nepodarilo potvrdiť. Skontroluj aktuálny zoznam dôkazov.'
                                    : remove.message}
                        </Notice>
                    )}

                    <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={remove.busy}
                            onClick={closeDialog}
                        >
                            {uncertain || stale
                                ? 'Skontrolovať dôkazy'
                                : 'Zrušiť'}
                        </Button>

                        <Button
                            type="submit"
                            size="sm"
                            loading={remove.busy}
                            disabled={blocked}
                        >
                            Odstrániť dôkaz
                        </Button>
                    </div>
                </form>
            </Sheet>
        </>
    )
}