import {
    documentHref,
    newDocumentHref,
} from './documentRoutes'

import { useCurrentUser } from '../../../auth/AuthProvider'
import { canAccess, EDITOR_ROLES } from '../adminAccess'
import {
    ArrowTopRightOnSquareIcon,
    DocumentTextIcon,
} from '@heroicons/react/20/solid'

import type {
    DocumentKind,
    DocumentOut,
} from '../../../api/types'

import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'

import {
    DataTable,
    type DataTableColumn,
} from '../../../components/ui/DataTable'

import { SearchInput } from '../../../components/ui/SearchInput'

import {
    Select,
    type SelectOption,
} from '../../../components/ui/Select'

import { documentKindLabels } from '../../../lib/promiseDetail'

import { AdminPageTitle } from '../components/AdminPageTitle'
import { AdminResource } from '../components/AdminResource'
import { useAdminResource } from '../useAdminResource'

import {
    filterDocuments,
    formatDocumentDate,
    pluralDocuments,
    safeDocumentUrl,
    type DocumentKindFilter,
    type DocumentListFilters,
} from './documentUtils'

// --- Document type filter ---------------------------------------

const kindOptions: readonly SelectOption<DocumentKindFilter>[] = [
    {
        value: 'all',
        label: 'Všetky typy',
    },
    ...(Object.keys(documentKindLabels) as DocumentKind[])
        .map(kind => ({
            value: kind,
            label: documentKindLabels[kind],
        })),
]

// --- Document source --------------------------------------------

function DocumentSource({
                            document,
                        }: {
    document: DocumentOut
}) {
    const url = safeDocumentUrl(document.url)

    if (!url) {
        return (
            <span className="text-sm text-muted">
        {document.url ? 'Neplatná URL' : 'Bez URL'}
      </span>
        )
    }

    return (
        <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Otvoriť zdroj: ${document.title} (nové okno)`}
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand underline-offset-4 hover:underline"
        >
            Otvoriť zdroj

            <ArrowTopRightOnSquareIcon
                aria-hidden="true"
                className="size-4 shrink-0"
            />
        </a>
    )
}

// --- Table columns ----------------------------------------------

const columns: DataTableColumn<DocumentOut>[] = [
    {
        key: 'title',
        header: 'Názov dokumentu',
        primary: true,
        className: 'min-w-[220px]',
        cell: document => (
            <span className="flex items-start gap-3">
        <DocumentTextIcon
            aria-hidden="true"
            className="size-5 shrink-0 text-brand"
        />

        <a
            href={documentHref(document.id)}
            className="min-w-0 break-words font-semibold text-ink underline-offset-4 hover:text-brand hover:underline"
        >
            {document.title}
        </a>
      </span>
        ),
    },
    {
        key: 'kind',
        header: 'Typ dokumentu',
        cell: document => (
            <Badge tone="neutral">
                {documentKindLabels[document.kind]}
            </Badge>
        ),
    },
    {
        key: 'published',
        header: 'Dátum vydania',
        cell: document => (
            <span className="text-sm whitespace-nowrap">
        {formatDocumentDate(document.published_at)}
      </span>
        ),
    },
    {
        key: 'source',
        header: 'Zdroj',
        cell: document => (
            <DocumentSource document={document} />
        ),
    },
]

// --- Document table ---------------------------------------------


type DocumentFilterProps = {
    filters: DocumentListFilters
    onFiltersChange: (
        filters: DocumentListFilters,
    ) => void
}

function DocumentTable({
                           documents,
                           filters,
                           onFiltersChange,
                       }: {
    documents: readonly DocumentOut[]
} & DocumentFilterProps) {
    const { query, kind } = filters

    const shown = filterDocuments(
        documents,
        query,
        kind,
    )

    const hasFilters =
        query !== '' || kind !== 'all'

    function clearFilters() {
        onFiltersChange({
            query: '',
            kind: 'all',
        })
    }

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <SearchInput
                    label="Hľadať dokument"
                    placeholder="Názov dokumentu..."
                    value={query}
                    onChange={query =>
                        onFiltersChange({
                            ...filters,
                            query,
                        })
                    }
                    className="w-full sm:flex-1"
                />

                <Select
                    label="Typ dokumentu"
                    options={kindOptions}
                    value={kind}
                    onChange={kind =>
                        onFiltersChange({
                            ...filters,
                            kind,
                        })
                    }
                    className="w-full sm:w-64"
                />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <p
                    role="status"
                    className="text-sm text-muted"
                >
                    Zobrazené: {pluralDocuments(shown.length)}
                </p>

                {hasFilters && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={clearFilters}
                    >
                        Zrušiť filtre
                    </Button>
                )}
            </div>

            <DataTable
                caption="Dokumenty v redakcii"
                columns={columns}
                rows={shown}
                rowKey={document => document.id}
                stackOnMobile
                minWidth="700px"
                emptyText={
                    hasFilters
                        ? 'Žiadny dokument nezodpovedá vyhľadávaniu alebo filtrom.'
                        : 'Zatiaľ nie sú evidované žiadne dokumenty.'
                }
            />
        </div>
    )
}

// --- Document list page -----------------------------------------

/** Document registry available to all editorial roles. */

/** Document registry available to all editorial roles. */
export function DocumentListPage(
    props: DocumentFilterProps,
) {
    const canCreate =
        canAccess(useCurrentUser(), EDITOR_ROLES)

    const documents = useAdminResource(
        (api, signal) =>
            api.listDocuments({ signal }),
    )

    return (
        <>
            <AdminPageTitle title="Dokumenty">
                Volebné programy a ďalšie zdrojové dokumenty
                politických sľubov.
            </AdminPageTitle>

            {canCreate && (
                <a
                    href={newDocumentHref}
                    className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-semibold text-white"
                >
                    Pridať dokument
                </a>
            )}

            <div className="mt-8">
                <AdminResource
                    resource={documents}
                    loadingTitle="Načítavam dokumenty…"
                    errorTitle="Dokumenty sa nepodarilo načítať"
                >
                    {list => (
                        <DocumentTable
                            documents={list}
                            {...props}
                        />
                    )}
                </AdminResource>
            </div>
        </>
    )
}

