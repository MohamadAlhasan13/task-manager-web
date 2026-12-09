import { setupServer } from 'msw/node'
import { handlers } from './handlers'

/** The mock API inside Vitest (Node). Started for every test in src/test/setup.ts. */
export const server = setupServer(...handlers)
