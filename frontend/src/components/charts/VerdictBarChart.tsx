import { ThemeProvider } from '@mui/material/styles'
import { BarChart, barClasses } from '@mui/x-charts/BarChart'
import { axisClasses } from '@mui/x-charts/ChartsAxis'
import { chartsGridClasses } from '@mui/x-charts/ChartsGrid'
import { verdicts, type VerdictKey } from '../../constants/verdicts'
import { cx } from '../../lib/cx'
import { fulfilledPercent } from '../../lib/stats'
import type { SubjectStats } from '../../types/promise'
import { EmptyState } from '../ui/EmptyState'
import { ChartDataTable } from './ChartDataTable'
import { ChartLegend } from './ChartLegend'
import { chartTheme } from './chartTheme'

export type VerdictBarChartProps = {
  stats: SubjectStats[]
  title?: string
  /** Verdicts shown as bars; Figma compares fulfilled vs. unfulfilled. */
  keys?: readonly VerdictKey[]
  className?: string
}

const chartSx = {
  [`& .${chartsGridClasses.line}`]: { stroke: 'var(--color-line)', strokeDasharray: '4 4' },
  [`& .${axisClasses.root} .${axisClasses.tickLabel}`]: { fill: 'var(--color-muted)', fontSize: 11 },
  [`& .${axisClasses.directionX} .${axisClasses.tickLabel}`]: { fill: 'var(--color-ink)', fontSize: 12, fontWeight: 600 },
  [`& .${axisClasses.directionX} .${axisClasses.line}`]: { stroke: 'var(--color-line)' },
  [`& .${barClasses.label}`]: { fill: 'var(--color-ink)', fontSize: 12, fontWeight: 700 },
}

// Figma: PartyCharts – "Splnené vs. nesplnené".
export function VerdictBarChart({ stats, title = 'Splnené vs. nesplnené', keys = ['splnene', 'nesplnene'], className }: VerdictBarChartProps) {
  if (stats.length === 0) return <EmptyState title="Zatiaľ nemáme dáta" message="Keď pribudnú overené sľuby, zobrazíme ich tu." className={className} />

  const max = Math.max(1, ...stats.flatMap(row => keys.map(key => row[key])))
  // One step of headroom so the value labels above the tallest bar fit (as in Figma).
  const axisMax = max + 1
  const best = [...stats].sort((a, b) => fulfilledPercent(b) - fulfilledPercent(a))[0]
  const worst = [...stats].sort((a, b) => b.nesplnene - a.nesplnene)[0]

  return (
    <section className={cx('flex flex-col rounded-3xl bg-white p-4 ring-1 ring-line lg:rounded-[28px] lg:p-7 lg:shadow-panel', className)}>
      <h3 className="text-base font-bold text-ink lg:text-xl">{title}</h3>
      <ChartLegend keys={keys} className="mt-2" />
      <ChartDataTable caption={title} stats={stats} keys={keys} />

      {/* Chart at the top, summary cards pushed to the bottom of the (stretched) card. */}
      <div className="flex flex-1 flex-col justify-between">
        <div aria-hidden="true" className="mt-5 h-48 w-full lg:mt-7 lg:h-[300px]">
          <ThemeProvider theme={chartTheme}>
            <BarChart
              hideLegend
              margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
              grid={{ horizontal: true }}
              borderRadius={8}
              slotProps={{ tooltip: { trigger: 'none' } }}
              axisHighlight={{ x: 'none' }}
              xAxis={[{ scaleType: 'band', data: stats.map(row => row.subject), disableTicks: true, categoryGapRatio: 0.45, barGapRatio: 0.25 }]}
              yAxis={[{ min: 0, max: axisMax, tickNumber: axisMax, width: 24, disableLine: true, disableTicks: true, valueFormatter: (value: number) => String(Math.round(value)) }]}
              series={keys.map(key => ({
                id: key,
                label: verdicts[key].label,
                color: verdicts[key].chartColor,
                data: stats.map(row => row[key]),
                barLabel: 'value' as const,
                barLabelPlacement: 'outside' as const,
                minBarSize: 3,
              }))}
              sx={chartSx}
            />
          </ThemeProvider>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2 lg:gap-3">
          <div className={cx('rounded-2xl p-3 lg:p-4', verdicts.splnene.softBgClass)}>
            <p className={cx('text-[11px] font-bold tracking-wide', verdicts.splnene.textClass)}>NAJLEPŠIE PLNÍ</p>
            <p className="mt-0.5 text-[15px] font-bold leading-tight text-ink">{best.subject}</p>
            <p className="text-xs text-ink/70">
              {best.splnene} z {best.total} sľubov
            </p>
          </div>
          <div className={cx('rounded-2xl p-3 lg:p-4', verdicts.nesplnene.softBgClass)}>
            <p className={cx('text-[11px] font-bold tracking-wide', verdicts.nesplnene.textClass)}>NAJVIAC NESPLNENÝCH</p>
            <p className="mt-0.5 text-[15px] font-bold leading-tight text-ink">{worst.subject}</p>
            <p className="text-xs text-ink/70">
              {worst.nesplnene} z {worst.total} sľubov
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
