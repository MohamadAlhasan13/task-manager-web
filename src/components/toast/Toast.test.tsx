import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TOAST_DURATION_MS, ToastProvider } from './ToastProvider'
import type { ToastTone } from './toastContext'
import { useToast } from './useToast'

function ShowButton({ message, tone }: { message: string; tone?: ToastTone }) {
  const toast = useToast()
  return <button onClick={() => toast.show(message, tone)}>show {message}</button>
}

describe('toasts', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows messages in a polite live region and hides success messages after a few seconds', () => {
    vi.useFakeTimers()
    render(
      <ToastProvider>
        <ShowButton message="Project archived" />
      </ToastProvider>,
    )

    act(() => screen.getByRole('button', { name: 'show Project archived' }).click())

    const region = screen.getByRole('list', { name: 'Notifications' })
    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toHaveTextContent('Project archived')

    act(() => vi.advanceTimersByTime(TOAST_DURATION_MS))
    expect(region).not.toHaveTextContent('Project archived')
  })

  it('keeps error messages until they are dismissed', async () => {
    render(
      <ToastProvider>
        <ShowButton message="Could not save" tone="danger" />
      </ToastProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'show Could not save' }))
    const region = screen.getByRole('list', { name: 'Notifications' })

    expect(region).toHaveTextContent('Could not save')
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }))
    expect(region).not.toHaveTextContent('Could not save')
  })

  it('stacks several messages', async () => {
    render(
      <ToastProvider>
        <ShowButton message="One" />
        <ShowButton message="Two" />
      </ToastProvider>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'show One' }))
    await userEvent.click(screen.getByRole('button', { name: 'show Two' }))

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['One×', 'Two×'])
  })

  it('useToast throws a clear error outside ToastProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => renderHook(() => useToast())).toThrow('useToast must be used inside <ToastProvider>')
  })
})
