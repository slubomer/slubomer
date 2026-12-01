import { useId } from 'react'
import { ThemeProvider } from '@mui/material/styles'
import { PieChart } from '@mui/x-charts/PieChart'
import { verdictKeys, verdicts, type VerdictKey } from '../../constants/verdicts'
import { cx } from '../../lib/cx'
import { fulfilledPercent, pluralPromises, verdictTotals } from '../../lib/stats'
import type { SubjectStats } from '../../types/promise'
import { EmptyState } from '../ui/EmptyState'
import { ChartDataTable } from './ChartDataTable'
import { ChartLegend } from './ChartLegend'
import { chartTheme } from './chartTheme'

/** Segments clockwise from the top, in the verdict config (= backend) order. */
const donutOrder: readonly VerdictKey[] = verdictKeys

export type VerdictDonutChartProps = {
  stats: SubjectStats[]
  title?: string
  /** Makes each donut a button, e.g. to open the filtered promise list. */
  onSelectSubject?: (subject: string) => void
  className?: string
}

export function subjectSummary(row: SubjectStats): string {
  return `${row.fullName ?? row.subject}: ${donutOrder.map(key => `${row[key]} ${verdicts[key].plural}`).join(', ')}`
}

function Donut({ row }: { row: SubjectStats }) {
  const gradientId = `donut${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const parts = donutOrder.filter(key => row[key] > 0)
  return (
    <div className="relative size-24 lg:size-38">
      <div aria-hidden="true" className="size-full drop-shadow-donut">
        <PieChart
          margin={0}
          hideLegend
          slotProps={{ tooltip: { trigger: 'none' } }}
          series={[
            // Light track behind the segments (visible in the gaps), as in Figma.
            { id: 'track', innerRadius: '75%', outerRadius: '100%', data: [{ id: 'track', value: 1, color: 'var(--color-track)' }] },
            {
              id: 'verdicts',
              innerRadius: '75%',
              outerRadius: '100%',
              paddingAngle: parts.length > 1 ? 8 : 0,
              cornerRadius: 8,
              sortingValues: 'none',
              data: parts.map(key => ({ id: key, value: row[key], label: verdicts[key].label, color: `url(#${gradientId}-${key})` })),
            },
          ]}
        >
          <defs>
            {donutOrder.map(key => (
              <linearGradient key={key} id={`${gradientId}-${key}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" style={{ stopColor: verdicts[key].chartGradient[0] }} />
                <stop offset="100%" style={{ stopColor: verdicts[key].chartGradient[1] }} />
              </linearGradient>
            ))}
          </defs>
        </PieChart>
      </div>
      <div aria-hidden="true" className="absolute inset-[20%] flex flex-col items-center justify-center rounded-full bg-white shadow-donut">
        <span className="text-xl font-bold leading-none text-brand lg:text-3xl">{fulfilledPercent(row)}%</span>
        <span className="mt-0.5 text-[10px] font-semibold text-muted lg:text-xs">splnených</span>
      </div>
    </div>
  )
}

// Figma: PartyCharts – "Plnenie podľa strán".
export function VerdictDonutChart({ stats, title = 'Plnenie podľa strán', onSelectSubject, className }: VerdictDonutChartProps) {
  if (stats.length === 0) return <EmptyState title="Zatiaľ nemáme dáta" message="Keď pribudnú overené sľuby, zobrazíme ich tu." className={className} />

  const totals = verdictTotals(stats)
  const all = stats.reduce((sum, row) => sum + row.total, 0)
  const best = [...stats].sort((a, b) => fulfilledPercent(b) - fulfilledPercent(a))[0]

  return (
    <section className={cx('rounded-3xl bg-white p-4 ring-1 ring-line lg:rounded-[28px] lg:p-7 lg:shadow-panel', className)}>
      <h3 className="text-base font-bold text-ink lg:text-xl">{title}</h3>
      <ChartLegend keys={donutOrder} className="mt-2" />
      <ChartDataTable caption={title} stats={stats} keys={donutOrder} />

      <ThemeProvider theme={chartTheme}>
        {/*
          Phones: one horizontally scrollable row (snaps per party; the next tile peeks in).
          It can be focused with Tab and scrolled with the arrow keys. From sm: a 3-column grid.
        */}
        <div
          role="region"
          aria-label={`${title} – posúvajte do strany`}
          tabIndex={0}
          className="-mx-4 mt-4 snap-x snap-mandatory overflow-x-auto scroll-px-4 px-4 pb-2 focus-visible:outline-offset-[-3px] sm:mx-0 sm:snap-none sm:overflow-visible sm:p-0 lg:mt-7"
        >
        <ul className="flex gap-2 sm:grid sm:grid-cols-3 lg:gap-3">
          {stats.map(row => {
            const content = (
              <>
                <Donut row={row} />
                <span lang="sk" title={row.fullName} className="mt-2.5 line-clamp-2 max-w-full break-words text-center text-sm font-bold leading-tight text-ink hyphens-auto lg:mt-4 lg:text-base">
                  {row.subject}
                </span>
                <span className="text-center text-xs leading-snug text-muted lg:mt-1 lg:text-[13px]">
                  {row.splnene} z {row.total} splnených
                </span>
              </>
            )
            const tile = 'flex h-full w-full flex-col items-center rounded-2xl bg-linear-to-b from-paper/80 to-white px-2 py-3 ring-1 ring-line/80 lg:rounded-3xl lg:px-3 lg:py-6'
            return (
              <li key={row.subject} className="w-36 shrink-0 snap-start sm:w-auto">

                {onSelectSubject ? (
                  <button
                    type="button"
                    onClick={() => onSelectSubject(row.subject)}
                    aria-label={subjectSummary(row)}
                    className={cx(tile, 'transition active:scale-[0.97] lg:hover:-translate-y-1 lg:hover:shadow-lift')}
                  >
                    {content}
                  </button>
                ) : (
                  <div className={tile}>{content}</div>
                )}
              </li>
            )
          })}
        </ul>
        </div>
      </ThemeProvider>

      <div className="mt-6 hidden grid-cols-[1.2fr_1fr] gap-3 lg:grid">
        <div className="rounded-3xl bg-brand p-5 text-white">
          <p className="text-[11px] font-bold tracking-[0.12em] text-white/65">RÝCHLY POHĽAD</p>
          <p className="mt-2 text-xl font-bold leading-tight">
            {best.subject} vedie s úspešnosťou {fulfilledPercent(best)} %
          </p>
          <p className="mt-2 text-[13px] leading-relaxed text-white/75">
            Podiel ukazuje, koľko zo všetkých sledovaných sľubov strany je už splnených.
          </p>
        </div>
        <div className="rounded-3xl bg-paper p-4 ring-1 ring-line">
          <p className="mb-2 text-[13px] font-bold text-muted">{pluralPromises(all)} spolu</p>
          <ul className="space-y-2.5">
            {donutOrder.map(key => (
              <li key={key} className="flex items-center gap-2">
                <span aria-hidden="true" className={cx('size-2.5 rounded-full', verdicts[key].solidBgClass)} />
                <span className="flex-1 text-[13px] text-muted">{verdicts[key].label}</span>
                <span className="text-sm font-bold text-ink">{totals[key]}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
