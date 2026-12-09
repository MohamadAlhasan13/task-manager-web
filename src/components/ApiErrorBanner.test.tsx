import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { ApiErrorBanner } from './ApiErrorBanner'

const body = (status: number, message: string) => ({ timestamp: '', status, error: '', message, path: '/api/x' })

describe('ApiErrorBanner', () => {
  it('offers Reload for a task changed by someone else', async () => {
    const onReload = vi.fn()
    const onRetry = vi.fn()
    const error = new ApiError(409, body(409, 'This task was changed by someone else. Reload it and try again.'))
    render(<ApiErrorBanner error={error} onReload={onReload} onRetry={onRetry} />)

    expect(screen.getByRole('alert')).toHaveTextContent('Changed by someone else')
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(onReload).toHaveBeenCalledOnce()
    expect(onRetry).not.toHaveBeenCalled()
  })

  it('offers Try again for a network error or a rate limit, with the wait time', async () => {
    const onRetry = vi.fn()
    const { rerender } = render(<ApiErrorBanner error={new ApiError(0, null)} onRetry={onRetry} />)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()

    rerender(<ApiErrorBanner error={new ApiError(429, body(429, 'Too many requests'), 12)} onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Please wait 12 seconds and try again.')
  })

  it('offers no retry for answers that would not change, like 403', () => {
    render(<ApiErrorBanner error={new ApiError(403, body(403, 'Only the project owner can do this'))} onRetry={vi.fn()} />)

    expect(screen.getByRole('alert')).toHaveTextContent('Only the project owner can do this')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
