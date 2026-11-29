import { cx } from '../../lib/cx'

export type LogoProps = {
  /** md = 32 px (header), sm = 28 px (footer). */
  size?: 'sm' | 'md'
  /** Hide the "Sľubomer" wordmark and show only the mark. */
  markOnly?: boolean
  /** light = white wordmark for dark backgrounds. */
  tone?: 'dark' | 'light'
  className?: string
}

const markSizes = { sm: 'size-7', md: 'size-8' }
const wordSizes = { sm: 'text-[21px]', md: 'text-2xl' }

/** Figma logo file, component "Logo": gradient tile with the rotated S mark + Momo Trust Display wordmark. */
export function Logo({ size = 'md', markOnly = false, tone = 'dark', className }: LogoProps) {
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      {/* Figma logo tile (gradient + mark) exported as one SVG. */}
      <img src="/assets/favicon.svg" alt="" aria-hidden="true" className={cx('block shrink-0', markSizes[size])} />
      {!markOnly && (
        <span className={cx('whitespace-nowrap font-logo leading-[1.4]', wordSizes[size], tone === 'light' ? 'text-white' : 'text-ink')}>
          Sľubomer
        </span>
      )}
    </span>
  )
}
