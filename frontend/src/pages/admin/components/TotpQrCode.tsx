import { QRCodeSVG } from 'qrcode.react'
import type { TotpSetup } from '../../../api/auth'

/** The secret in groups of four, as authenticator apps expect it typed. */
export function formatSecret(secret: string): string {
  return secret.replace(/(.{4})/g, '$1 ').trim()
}

/** QR code for the authenticator app, with the secret to type in by hand as a fallback. */
export function TotpQrCode({ setup }: { setup: TotpSetup }) {
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      <div className="shrink-0 rounded-2xl bg-white p-3 ring-1 ring-line">
        <QRCodeSVG value={setup.otpauth_uri} size={176} marginSize={0} title="QR kód pre overovaciu aplikáciu" />
      </div>
      <div className="min-w-0 text-[15px]">
        <p className="text-muted">V aplikácii zvoľ „Pridať účet“ a naskenuj kód. Nedá sa skenovať? Zadaj kľúč ručne:</p>
        <p className="mt-2 break-all rounded-xl bg-paper px-3 py-2 font-mono text-sm font-semibold tracking-wider" aria-label={`Kľúč: ${setup.secret}`}>
          {formatSecret(setup.secret)}
        </p>
      </div>
    </div>
  )
}
