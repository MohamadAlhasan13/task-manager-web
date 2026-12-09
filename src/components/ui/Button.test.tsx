import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './Button'
import { ButtonLink } from './ButtonLink'

describe('Button', () => {
  it('is type="button" by default so it never submits a form by accident', async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    render(
      <form onSubmit={(event) => onSubmit(event.nativeEvent)}>
        <Button>Plain</Button>
        <Button type="submit">Save</Button>
      </form>,
    )

    expect(screen.getByRole('button', { name: 'Plain' })).toHaveAttribute('type', 'button')
    await userEvent.click(screen.getByRole('button', { name: 'Plain' }))
    expect(onSubmit).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('is disabled and busy while loading, and ignores clicks', async () => {
    const onClick = vi.fn()
    render(
      <Button loading onClick={onClick}>
        Saving
      </Button>,
    )

    const button = screen.getByRole('button', { name: 'Saving' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('forwards a ref to the native button', () => {
    const ref = { current: null as HTMLButtonElement | null }
    render(<Button ref={ref}>Focus me</Button>)

    expect(ref.current).toBe(screen.getByRole('button', { name: 'Focus me' }))
  })
})

describe('ButtonLink', () => {
  it('is a real link with the button look', () => {
    render(
      <MemoryRouter>
        <ButtonLink to="/projects">All projects</ButtonLink>
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'All projects' })).toHaveAttribute('href', '/projects')
  })
})
