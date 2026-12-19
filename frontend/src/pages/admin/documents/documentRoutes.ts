import { adminHref, hashPath } from '../../../nav'

export type DocumentsRoute =
    | { view: 'list' }
    | { view: 'new' }
    | { view: 'detail'; id: number }
    | { view: 'unknown' }

export const documentsHref = adminHref('documents')

export const newDocumentHref = `${documentsHref}/novy`

/** Link to an individual document. */
export function documentHref(id: number): string {
    return `${documentsHref}/${id}`
}

/** Determines the page within the document registry. */
export function documentsRoute(
    hash: string,
): DocumentsRoute {
    const path = hashPath(hash)
    const base = hashPath(documentsHref)

    if (path === base) {
        return { view: 'list' }
    }

    if (!path.startsWith(`${base}/`)) {
        return { view: 'unknown' }
    }

    const segment = path.slice(base.length + 1)

    if (segment === 'novy') {
        return { view: 'new' }
    }

    if (!/^[1-9]\d*$/.test(segment)) {
        return { view: 'unknown' }
    }

    const id = Number(segment)

    if (!Number.isSafeInteger(id)) {
        return { view: 'unknown' }
    }

    return {
        view: 'detail',
        id,
    }
}