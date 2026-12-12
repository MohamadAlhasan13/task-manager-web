/**
 * Whether the app talks to the mock API (MSW) instead of Spring Boot.
 * On by default in development (Phase 3 builds the screens against the API contract);
 * `npm run dev:api` (or VITE_API_MOCK=false in .env.local) uses the real backend. Never on in production builds.
 * Tests don't use this switch: they always run against the mock in Node (src/test/setup.ts).
 */
export const USE_MOCK_API =
  import.meta.env.DEV && import.meta.env.MODE !== 'test' && import.meta.env.VITE_API_MOCK !== 'false'
