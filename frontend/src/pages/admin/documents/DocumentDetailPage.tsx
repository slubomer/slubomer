
import {
    ArrowLeftIcon,
    ArrowTopRightOnSquareIcon,
} from '@heroicons/react/20/solid'

import {
    DocumentMagnifyingGlassIcon,
} from '@heroicons/react/24/outline'

import type { DocumentOut } from '../../../api/types'

import { Badge } from '../../../components/ui/Badge'
import { StatePanel } from '../../../components/ui/StatePanel'

import {
    documentKindLabels,
} from '../../../lib/promiseDetail'

import { navigate } from '../../../nav'

import { AdminCard } from '../components/AdminCard'
import { AdminPageTitle } from '../components/AdminPageTitle'
import { AdminResource } from '../components/AdminResource'
import { useAdminResource } from '../useAdminResource'

import { documentsHref } from './documentRoutes'

import {
    formatDocumentDate,
    safeDocumentUrl,
} from './documentUtils'

// --- Not found --------------------------------------------------

export function DocumentNotFound() {
    return (
        <StatePanel
            icon={<DocumentMagnifyingGlassIcon />}
            iconTone="bg-sun-soft text-sun-ink"
            title="Dokument sa nenašiel"
            message="Adresa nevedie na žiadny evidovaný dokument."
            action={{
                label: 'Na zoznam dokumentov',
                onClick: () => navigate(documentsHref),
            }}
        />
    )
}

// --- Document metadata ------------------------------------------

function DocumentDetails({
                             document,
                         }: {
    document: DocumentOut
}) {
    const url = safeDocumentUrl(document.url)

    return (
        <>
            <AdminPageTitle
                title={
                    <span className="break-words">
            {document.title}
          </span>
                }
            >
                Detail zdrojového dokumentu.
            </AdminPageTitle>

            <AdminCard
                title="Informácie o dokumente"
                className="mt-8"
            >
                <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                    <div>
                        <dt className="text-sm text-muted">
                            Identifikátor
                        </dt>

                        <dd className="mt-1 font-semibold">
                            {document.id}
                        </dd>
                    </div>

                    <div>
                        <dt className="text-sm text-muted">
                            Typ dokumentu
                        </dt>

                        <dd className="mt-1">
                            <Badge tone="neutral">
                                {documentKindLabels[document.kind]}
                            </Badge>
                        </dd>
                    </div>

                    <div>
                        <dt className="text-sm text-muted">
                            Dátum vydania
                        </dt>

                        <dd className="mt-1 font-semibold">
                            {formatDocumentDate(
                                document.published_at,
                            )}
                        </dd>
                    </div>

                    <div className="border-t border-line pt-5 sm:col-span-2">
                        <dt className="text-sm text-muted">
                            URL zdroja
                        </dt>

                        <dd className="mt-2">
                            {url ? (
                                <>
                                    <a
                                        href={url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`Otvoriť zdroj: ${document.title} (nové okno)`}
                                        className="inline-flex max-w-full items-start gap-2 font-semibold text-brand underline underline-offset-4"
                                    >
                    <span className="min-w-0 break-all">
                      {url}
                    </span>

                                        <ArrowTopRightOnSquareIcon
                                            aria-hidden="true"
                                            className="size-4 shrink-0"
                                        />
                                    </a>

                                    <p className="mt-2 text-sm text-muted">
                                        Zdroj sa otvorí v novom okne.
                                    </p>
                                </>
                            ) : (
                                <p className="text-sm text-muted">
                                    {document.url
                                        ? 'Dokument nemá platnú URL adresu.'
                                        : 'Dokument nemá uvedenú URL adresu.'}
                                </p>
                            )}
                        </dd>
                    </div>

                </dl>
            </AdminCard>
        </>
    )
}

// --- Document detail page ---------------------------------------

/**
 * The backend currently provides the full document registry,
 * not a separate endpoint for a single document.
 */
export function DocumentDetailPage({
                                       id,
                                   }: {
    id: number
}) {
    const documents = useAdminResource(
        (api, signal) =>
            api.listDocuments({ signal }),
    )

    return (
        <>
            <a
                href={documentsHref}
                className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand underline-offset-4 hover:underline"
            >
                <ArrowLeftIcon
                    aria-hidden="true"
                    className="size-5"
                />

                Späť na zoznam dokumentov
            </a>

            <AdminResource
                resource={documents}
                loadingTitle="Načítavam dokument…"
                errorTitle="Dokument sa nepodarilo načítať"
            >
                {list => {
                    const document = list.find(
                        item => item.id === id,
                    )

                    if (!document) {
                        return <DocumentNotFound />
                    }

                    return (
                        <DocumentDetails document={document} />
                    )
                }}
            </AdminResource>
        </>
    )
}
