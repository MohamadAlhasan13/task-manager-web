import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App'
import { AuthProvider } from './auth/AuthProvider'
import { QueryProvider } from './api/QueryProvider'
import { USE_MOCK_API } from './api/mode'
import { ToastProvider } from './components/toast/ToastProvider'
import './styles/global.css'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('index.html must contain <div id="root">')
}

/**
 * In development the mock API (MSW) answers every /api request, unless VITE_API_MOCK=false.
 * `USE_MOCK_API` is false in production builds, so the mock code is left out of the bundle.
 */
async function enableMocking() {
  // The literal import.meta.env.DEV check (not only USE_MOCK_API) lets the bundler drop this branch.
  if (import.meta.env.DEV && USE_MOCK_API) {
    const { startMockApi } = await import('./mocks/browser')
    await startMockApi()
  }
}

void enableMocking().then(() => {
  createRoot(rootElement).render(
    <StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <QueryProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
          </QueryProvider>
        </AuthProvider>
      </BrowserRouter>
    </StrictMode>,
  )
})
