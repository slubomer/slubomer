import type { AuditEntry, CategoryAdmin, PromiseState } from '../../../api/admin'
import type { DocumentOut, PromiseType } from '../../../api/types'
import { promiseStates } from '../../../constants/promiseStates'
import { promiseTypeList } from '../../../constants/promiseTypes'
import { ScrollArea } from '../../../components/ui/ScrollArea'
import { formatDateTime } from '../../../lib/dates'

const actionLabels: Record<string, string> = {
  create: 'Sľub pridaný',
  update: 'Sľub upravený',
  approve: 'Sľub schválený',
  reject: 'Sľub zamietnutý',
  import: 'Sľub importovaný',
}

type Lookups = { categories: readonly CategoryAdmin[]; documents: readonly DocumentOut[] }

type FieldFormat = { label: string; format?: (value: unknown, lookups: Lookups) => string | null }

const typeLabels: Record<string, string> = Object.fromEntries(promiseTypeList.map(type => [type.key, type.label]))

/*
 * The fields of a promise as the audit log stores them (database columns), in display order.
 * Internal columns (search text, slug, timestamps) are left out. Subjects have no id in the
 * API, so a subject change says only that it changed (format returns null).
 */
const fields: Record<string, FieldFormat> = {
  title: { label: 'Názov' },
  description: { label: 'Popis' },
  subject_id: { label: 'Subjekt', format: () => null },
  category_id: { label: 'Kategória', format: (value, { categories }) => categories.find(category => category.id === value)?.label ?? `č. ${value}` },
  type: { label: 'Typ', format: value => typeLabels[value as PromiseType] ?? String(value) },
  document_id: { label: 'Dokument', format: (value, { documents }) => documents.find(document => document.id === value)?.title ?? `č. ${value}` },
  page: { label: 'Strana' },
  quote: { label: 'Doslovná citácia' },
  state: { label: 'Stav', format: value => promiseStates[value as PromiseState]?.label ?? String(value) },
}

function show(field: FieldFormat, value: unknown, lookups: Lookups): string | null {
  if (value === null || value === undefined || value === '') return '–'
  return field.format ? field.format(value, lookups) : String(value)
}

/** What changed in one entry, readable: "Strana: 12 → 14". Creation lists nothing (the whole promise is new). */
export function describeChanges(entry: AuditEntry, lookups: Lookups): { key: string; label: string; before: string | null; after: string | null }[] {
  if (entry.action === 'create' || entry.action === 'import') return []
  const before = entry.before ?? {}
  const after = entry.after ?? {}
  return Object.keys(fields)
    .filter(key => key in before || key in after)
    .map(key => ({ key, label: fields[key].label, before: show(fields[key], before[key], lookups), after: show(fields[key], after[key], lookups) }))
}

/** History of one promise from the audit log: who, when, what changed and why (newest first). */
export function ChangeHistory({ entries, lookups }: { entries: readonly AuditEntry[]; lookups: Lookups }) {
  if (entries.length === 0) return <p className="text-[15px] text-muted">Zatiaľ bez zmien.</p>
  return (
    // Three entries are visible, older ones scroll.
    <ScrollArea label="História zmien">
      <ol className="flex flex-col gap-4">
        {entries.map(entry => {
          const changes = describeChanges(entry, lookups)
          return (
            <li key={entry.id} className="border-l-2 border-line pl-4">
              <p className="text-[15px] font-bold">{actionLabels[entry.action] ?? entry.action}</p>
              <p className="text-[13px] text-muted">
                <time dateTime={entry.created_at}>{formatDateTime(entry.created_at)}</time> · {entry.actor?.name ?? 'Systém'}
              </p>
              {changes.length > 0 && (
                <ul className="mt-2 flex flex-col gap-1.5 text-sm">
                  {changes.map(change => (
                    <li key={change.key}>
                      <span className="font-semibold">{change.label}:</span>{' '}
                      {change.before === null ? (
                        'zmenený'
                      ) : (
                        <>
                          <del className="text-muted">{change.before}</del> → <ins className="no-underline">{change.after}</ins>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {entry.reason && (
                <p className="mt-2 text-sm">
                  <span className="font-semibold">Dôvod:</span> {entry.reason}
                </p>
              )}
            </li>
          )
        })}
      </ol>
    </ScrollArea>
  )
}
