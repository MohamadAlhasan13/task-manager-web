import { createContext } from 'react'

export type ToastTone = 'success' | 'info' | 'danger'

export interface ToastApi {
  /** Shows a short message for a few seconds. Errors stay until dismissed. */
  show: (message: string, tone?: ToastTone) => void
}

export const ToastContext = createContext<ToastApi | null>(null)
