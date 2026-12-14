import { useRef, useState, type ChangeEvent } from 'react'
import {
    ArrowLeftIcon,
    ArrowUpTrayIcon,
    DocumentTextIcon,
} from '@heroicons/react/20/solid'
import type {
    PromiseImportFile,
    PromiseImportResult,
} from '../../../api/admin'
import { useCurrentUser } from '../../../auth/AuthProvider'
import { Button } from '../../../components/ui/Button'
import { Notice } from '../../../components/ui/Notice'
import { canEditPromises } from '../adminAccess'
import { AdminCard } from '../components/AdminCard'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { NoAccessState } from '../components/NoAccessState'
import {
    parsePromiseImport,
    promiseImportIssuesFromApi,
} from './promiseImport'

import { PromiseImportResults } from './PromiseImportResults'
import { adminPromisesListLocation } from './promiseRoutes'
import { isApiError } from '../../../api/errors'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { useAdminAction } from '../useAdminAction'

type SelectedFile =
    | { status: 'empty' }
    | { status: 'reading'; file: File }
    | { status: 'invalid'; file: File; error: string }
    | { status: 'ready'; file: File; data: PromiseImportFile }

function formatFileSize(bytes: number): string {
    const format = new Intl.NumberFormat('sk-SK', {
        maximumFractionDigits: 1,
    })

    if (bytes < 1024) return `${bytes} B`

    if (bytes < 1024 * 1024) {
        return `${format.format(bytes / 1024)} kB`
    }

    return `${format.format(bytes / (1024 * 1024))} MB`
}

function readFileText(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()

        reader.onload = () => {
            if (typeof reader.result === 'string') {
                resolve(reader.result)
            } else {
                reject(new Error('Invalid file content'))
            }
        }

        reader.onerror = () => {
            reject(new Error('File reading failed'))
        }

        reader.onabort = () => {
            reject(new Error('File reading aborted'))
        }

        reader.readAsText(file, 'UTF-8')
    })
}

/** Promise import page (F-12), available to editors and admins. */
export function PromiseImportPage() {
    const user = useCurrentUser()

    if (!canEditPromises(user)) {
        return (
            <NoAccessState
                message="Sľuby môže importovať redaktor alebo administrátor."
            />
        )
    }

    return <PromiseImportForm />
}


function PromiseImportForm() {
    const [selected, setSelected] = useState<SelectedFile>({
        status: 'empty',
    })

    const fileInput = useRef<HTMLInputElement>(null)
    const selectionVersion = useRef(0)

    const [confirmOpen, setConfirmOpen] = useState(false)

    const [importResult, setImportResult] =
        useState<PromiseImportResult | null>(null)

    const importInFlight = useRef(false)

    const action = useAdminAction(
        (api, data: PromiseImportFile) =>
            api.importPromises(data, {
                timeoutMs: 120_000,
            }),
    )

    const outcomeUnknown =
        action.error !== null &&
        (
            !isApiError(action.error) ||
            action.error.kind !== 'http' ||
            action.error.status === 408 ||
            action.error.status >= 500
        )
    const validationIssues = promiseImportIssuesFromApi(action.error)

    async function handleFileChange(
        event: ChangeEvent<HTMLInputElement>,
    ) {
        if (importInFlight.current || confirmOpen) return

        const file = event.currentTarget.files?.[0]
        const version = ++selectionVersion.current

        action.reset()
        setImportResult(null)


        if (!file) {
            setSelected({ status: 'empty' })
            return
        }

        if (!file.name.toLowerCase().endsWith('.json')) {
            setSelected({
                status: 'invalid',
                file,
                error: 'Vyber súbor s príponou .json.',
            })
            return
        }

        setSelected({ status: 'reading', file })

        try {
            const text = await readFileText(file)

            // Ignore an older file if the selection has changed.
            if (version !== selectionVersion.current) return

            const result = parsePromiseImport(text)

            if (!result.ok) {
                setSelected({
                    status: 'invalid',
                    file,
                    error: result.error,
                })
                return
            }

            setSelected({
                status: 'ready',
                file,
                data: result.data,
            })
        } catch {
            if (version !== selectionVersion.current) return

            setSelected({
                status: 'invalid',
                file,
                error: 'Súbor sa nepodarilo načítať.',
            })
        }
    }

    function removeFile() {
        if (importInFlight.current || confirmOpen) return

        selectionVersion.current += 1
        setSelected({ status: 'empty' })
        setImportResult(null)
        action.reset()

        if (fileInput.current) {
            fileInput.current.value = ''
            fileInput.current.focus()
        }
    }


    function openConfirmation() {
        if (
            selected.status !== 'ready' ||
            importInFlight.current ||
            importResult !== null ||
            outcomeUnknown
        ) {
            return
        }

        action.reset()
        setConfirmOpen(true)
    }

    function closeConfirmation() {
        if (!importInFlight.current) {
            setConfirmOpen(false)
        }
    }

    async function confirmImport() {
        if (
            !confirmOpen ||
            selected.status !== 'ready' ||
            importInFlight.current ||
            importResult !== null ||
            outcomeUnknown
        ) {
            return
        }

        importInFlight.current = true

        try {
            const result = await action.run(selected.data)

            if (result !== undefined) {
                setImportResult(result)
            }
        } finally {
            importInFlight.current = false
            setConfirmOpen(false)
        }
    }


    return (
        <>
            <a
                href={adminPromisesListLocation()}
                className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand underline-offset-4 hover:underline"
            >
                <ArrowLeftIcon aria-hidden="true" className="size-5" />
                Späť na zoznam sľubov
            </a>

            <div className="mt-2">
                <AdminPageTitle title="Import sľubov">
                    Import politických sľubov, verdiktov a dôkazov
                    zo súboru JSON.
                </AdminPageTitle>
            </div>

            <div className="mt-8 max-w-3xl">
                <AdminCard title="Importný súbor">
                    <p className="text-[15px] text-muted">
                        Priprav JSON súbor v podporovanom formáte.
                        Každý sľub musí obsahovať politický subjekt,
                        názov a text sľubu.
                    </p>

                    <div className="mt-5 rounded-2xl border border-dashed border-line p-5 sm:p-8">
                        <div className="flex flex-col items-center text-center">
                            <ArrowUpTrayIcon
                                aria-hidden="true"
                                className="size-10 text-brand"
                            />

                            <label
                                htmlFor="promise-import-file"
                                className="mt-3 font-semibold"
                            >
                                Vybrať JSON súbor
                            </label>

                            <p
                                id="promise-import-hint"
                                className="mt-1 text-sm text-muted"
                            >
                                Podporovaný formát: .json
                            </p>
                        </div>

                        <input
                            ref={fileInput}
                            id="promise-import-file"
                            type="file"
                            accept=".json,application/json"
                            disabled={action.busy || confirmOpen}
                            aria-describedby={
                                selected.status === 'invalid'
                                    ? 'promise-import-hint promise-import-error'
                                    : 'promise-import-hint'
                            }
                            aria-invalid={selected.status === 'invalid' || undefined}
                            onChange={handleFileChange}
                            className="mt-5 block w-full min-w-0 rounded-xl text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-xl file:border-0 file:bg-brand file:px-4 file:py-3 file:font-semibold file:text-white focus-visible:outline-2 focus-visible:outline-brand"
                        />
                    </div>

                    {selected.status !== 'empty' && (
                        <div className="mt-5 space-y-4 rounded-2xl border border-line p-4">
                            <div className="flex flex-wrap items-center gap-3">
                                <DocumentTextIcon
                                    aria-hidden="true"
                                    className="size-8 shrink-0 text-brand"
                                />

                                <div className="min-w-0 flex-1">
                                    <p className="break-all font-semibold">
                                        {selected.file.name}
                                    </p>

                                    <p className="text-sm text-muted">
                                        {formatFileSize(selected.file.size)}
                                    </p>
                                </div>

                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={removeFile}
                                    disabled={action.busy || confirmOpen}
                                >
                                    Odstrániť súbor
                                </Button>
                            </div>

                            {selected.status === 'reading' && (
                                <p role="status" className="text-sm text-muted">
                                    Načítavam a kontrolujem súbor…
                                </p>
                            )}

                            {selected.status === 'invalid' && (
                                <div id="promise-import-error">
                                    <Notice tone="error" role="alert">
                                        {selected.error}
                                    </Notice>
                                </div>
                            )}

                            {selected.status === 'ready' && (
                                <>
                                    <Notice tone="success" role="status">
                                        Základná kontrola JSON úspešná.
                                    </Notice>

                                    <div className="rounded-2xl bg-paper p-4">
                                        <p className="text-sm text-muted">
                                            Počet sľubov v súbore
                                        </p>

                                        <p className="mt-1 text-3xl font-bold text-brand">
                                            {selected.data.sluby.length}
                                        </p>
                                    </div>


                                    {importResult === null && (
                                        <p className="text-sm text-muted">
                                            Podrobnú kontrolu vykoná backend pri importe.
                                        </p>
                                    )}


                                    {validationIssues.length > 0 && (
                                        <div role="alert" className="space-y-3">
                                            <Notice tone="error">
                                                Importný súbor obsahuje neplatné údaje.
                                            </Notice>

                                            <p className="text-sm text-muted">
                                                Oprav nasledujúce chyby v JSON súbore
                                                a vyber opravený súbor.
                                            </p>

                                            <ul className="space-y-2">
                                                {validationIssues.map((issue, index) => (
                                                    <li
                                                        key={`${issue.location}-${index}`}
                                                        className="rounded-xl border border-line p-3"
                                                    >
                                                        <p className="break-words text-sm font-semibold">
                                                            {issue.location}
                                                        </p>

                                                        <p className="mt-1 break-words text-sm text-muted">
                                                            {issue.message}
                                                        </p>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {action.message &&
                                        !outcomeUnknown &&
                                        validationIssues.length === 0 && (
                                            <Notice tone="error" role="alert">
                                                {action.message}
                                            </Notice>
                                        )}

                                    {outcomeUnknown && (
                                        <Notice tone="warning" role="alert">
                                            Výsledok importu sa nepodarilo potvrdiť.
                                            Import mohol prebehnúť. Pred ďalším pokusom
                                            skontroluj údaje v zozname sľubov.
                                        </Notice>
                                    )}

                                    {importResult !== null ? (
                                        <PromiseImportResults
                                            result={importResult}
                                            onReset={removeFile}
                                        />
                                    ) : (
                                        <div className="flex flex-wrap justify-end gap-3">
                                            <Button
                                                leftIcon={<ArrowUpTrayIcon />}
                                                onClick={openConfirmation}
                                                loading={action.busy}
                                                disabled={outcomeUnknown}
                                            >
                                                Importovať sľuby
                                            </Button>
                                        </div>
                                    )}


                                </>
                            )}
                        </div>
                    )}

                </AdminCard>
            </div>

            <ConfirmDialog
                open={confirmOpen}
                onClose={closeConfirmation}
                title="Importovať sľuby?"
                message={
                    action.busy
                        ? 'Prebieha import. Nezatváraj túto stránku.'
                        : selected.status === 'ready'
                            ? `Importuješ ${selected.data.sluby.length} sľubov zo súboru ${selected.file.name}. Import môže doplniť existujúce záznamy a zverejniť údaje, ktoré spĺňajú podmienky publikovania.`
                            : ''
                }
                confirmLabel={
                    action.busy
                        ? 'Importujem…'
                        : 'Potvrdiť import'
                }
                onConfirm={confirmImport}
                busy={action.busy}
            />
        </>
    )
}

