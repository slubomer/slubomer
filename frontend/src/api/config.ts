/**
 * Backend address, from environment variables (see `frontend/.env.example`).
 *
 * - `VITE_API_URL` – backend origin, e.g. `https://api.slubomer.sk` (without `/api/v1`).
 *   Empty = same origin as the web; in `npm run dev` Vite then proxies `/api`
 *   to `VITE_API_PROXY_TARGET` (default http://localhost:8000), so no CORS is needed.
 */
export const API_PREFIX = '/api/v1'

/** Default request timeout in milliseconds. */
export const DEFAULT_TIMEOUT_MS = 10_000

// `import.meta.env` exists in Vite builds, not when tests run directly in Node.
const env: Partial<ImportMetaEnv> = import.meta.env ?? {}

export function resolveApiBaseUrl(origin: string | undefined = env.VITE_API_URL): string {
  const trimmed = (origin ?? '').trim().replace(/\/+$/, '')
  return `${trimmed}${API_PREFIX}`
}

export const API_BASE_URL = resolveApiBaseUrl()
