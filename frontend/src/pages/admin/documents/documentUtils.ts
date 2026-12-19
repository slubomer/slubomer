
import type {
    DocumentKind,
    DocumentOut,
} from '../../../api/types'
import { pluralize } from '../../../lib/plural'

export type DocumentKindFilter = DocumentKind | 'all'

export type DocumentListFilters = {
    query: string
    kind: DocumentKindFilter
}

const dateFormatter = new Intl.DateTimeFormat('sk-SK', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
})

/** Formats a document publication date without a timezone shift. */
export function formatDocumentDate(
    value: string | null,
): string {
    if (!value) return 'Neuvedený'

    const date = new Date(value)

    return Number.isNaN(date.getTime())
        ? 'Neuvedený'
        : dateFormatter.format(date)
}

/** Normalizes text for case- and accent-insensitive search. */
function normalizeSearch(value: string): string {
    return value
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLocaleLowerCase('sk-SK')
        .trim()
}

/** Filters the locally loaded document registry. */
export function filterDocuments(
    documents: readonly DocumentOut[],
    query: string,
    kind: DocumentKindFilter,
): DocumentOut[] {
    const search = normalizeSearch(query)

    return documents.filter(document => {
        const matchesKind =
            kind === 'all' || document.kind === kind

        const matchesSearch =
            normalizeSearch(document.title).includes(search)

        return matchesKind && matchesSearch
    })
}

/** Only HTTP and HTTPS sources may be opened as external links. */
export function safeDocumentUrl(
    value: string | null,
): string | null {
    if (!value) return null

    try {
        const url = new URL(value)

        if (
            url.protocol !== 'http:' &&
            url.protocol !== 'https:'
        ) {
            return null
        }

        return url.href
    } catch {
        return null
    }
}

export function pluralDocuments(count: number): string {
    return pluralize(count, [
        'dokument',
        'dokumenty',
        'dokumentov',
    ])
}
