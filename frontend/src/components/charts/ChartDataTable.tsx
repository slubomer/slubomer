import { verdicts, type VerdictKey } from '../../constants/verdicts'
import type { SubjectStats } from '../../types/promise'

/** Screen-reader table with the numbers behind a chart (the SVG itself is hidden from AT). */
export function ChartDataTable({ caption, stats, keys }: { caption: string; stats: SubjectStats[]; keys: readonly VerdictKey[] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Subjekt</th>
          {keys.map(key => (
            <th key={key} scope="col">
              {verdicts[key].label}
            </th>
          ))}
          <th scope="col">Spolu</th>
        </tr>
      </thead>
      <tbody>
        {stats.map(row => (
          <tr key={row.subject}>
            <th scope="row">{row.fullName ?? row.subject}</th>
            {keys.map(key => (
              <td key={key}>{row[key]}</td>
            ))}
            <td>{row.total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
