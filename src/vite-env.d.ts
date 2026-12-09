/// <reference types="vite/client" />
/// <reference types="msw/vite/client" />

interface ImportMetaEnv {
  /** Base URL of the Spring Boot API, e.g. http://localhost:8080 */
  readonly VITE_API_URL?: string
  /** Development only: "false" turns the mock API off and uses VITE_API_URL. Default: mock on. */
  readonly VITE_API_MOCK?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
