import type { PromiseImportResult } from '../../../api/admin'
import { Button, ButtonLink } from '../../../components/ui/Button'
import { Notice } from '../../../components/ui/Notice'
import { adminPromisesHref } from './promiseRoutes'

type PromiseImportResultsProps = {
    result: PromiseImportResult
    onReset: () => void
}

/** Displays the statistics returned by a successful promise import. */
export function PromiseImportResults({
                                         result,
                                         onReset,
                                     }: PromiseImportResultsProps) {
    const statistics = [
        {
            label: 'Vytvorené sľuby',
            value: result.created,
        },
        {
            label: 'Aktualizované sľuby',
            value: result.updated,
        },
        {
            label: 'Preskočené sľuby',
            value: result.skipped,
        },
        {
            label: 'Pridané verdikty',
            value: result.verdicts,
        },
        {
            label: 'Pridané dôkazy',
            value: result.evidence,
        },
    ]

    const format = new Intl.NumberFormat('sk-SK')

    const noChanges =
        result.created === 0 &&
        result.updated === 0 &&
        result.skipped > 0

    return (
        <section
            aria-labelledby="promise-import-results-title"
            className="space-y-4"
        >
            <Notice tone="success" role="status">
                Import bol úspešne dokončený.
            </Notice>

            <h3
                id="promise-import-results-title"
                className="text-lg font-bold"
            >
                Výsledky importu
            </h3>

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {statistics.map(statistic => (
                    <div
                        key={statistic.label}
                        className="rounded-2xl bg-paper p-4"
                    >
                        <dt className="text-sm text-muted">
                            {statistic.label}
                        </dt>

                        <dd className="mt-1 text-3xl font-bold text-brand">
                            {format.format(statistic.value)}
                        </dd>
                    </div>
                ))}
            </dl>

            {noChanges && (
                <Notice tone="info">
                    Žiadny sľub nebol vytvorený ani aktualizovaný.
                </Notice>
            )}

            <p className="text-sm text-muted">
                Preskočené sľuby neobsahovali nové údaje
                alebo boli duplicitné.
            </p>

            <div className="flex flex-wrap justify-end gap-3">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={onReset}
                >
                    Importovať ďalší súbor
                </Button>

                <ButtonLink
                    href={adminPromisesHref()}
                    size="sm"
                >
                    Zobraziť sľuby
                </ButtonLink>
            </div>
        </section>
    )
}
