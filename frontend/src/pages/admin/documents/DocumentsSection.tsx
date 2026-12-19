import { useState } from 'react'

import { useLocationHash } from '../../../hooks/useLocationHash'

import {
    DocumentDetailPage,
    DocumentNotFound,
} from './DocumentDetailPage'

import { DocumentListPage } from './DocumentListPage'
import { NewDocumentPage } from './NewDocumentPage'

import { documentsRoute } from './documentRoutes'

import type {
    DocumentListFilters,
} from './documentUtils'

/** Document registry and its individual pages. */
export function DocumentsSection() {
    const hash = useLocationHash()
    const route = documentsRoute(hash)

    const [filters, setFilters] =
        useState<DocumentListFilters>({
            query: '',
            kind: 'all',
        })

    switch (route.view) {
        case 'list':
            return (
                <DocumentListPage
                    filters={filters}
                    onFiltersChange={setFilters}
                />
            )

        case 'new':
            return <NewDocumentPage />

        case 'detail':
            return (
                <DocumentDetailPage
                    key={route.id}
                    id={route.id}
                />
            )

        case 'unknown':
            return <DocumentNotFound />
    }
}