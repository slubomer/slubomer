/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend origin without `/api/v1`, e.g. https://api.slubomer.sk. Empty = same origin. */
  readonly VITE_API_URL?: string
  /** Dev server only: where Vite proxies `/api` and `/health`. Default http://localhost:8000. */
  readonly VITE_API_PROXY_TARGET?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
