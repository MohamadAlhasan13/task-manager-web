import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { Badge } from './Badge'
import { Card } from './Card'
import { EmptyState } from './EmptyState'
import { ErrorBanner } from './ErrorBanner'
import { PageHeader } from './PageHeader'
import { Pagination } from './Pagination'
import { Spinner } from './Spinner'

describe('Pagination', () => {
  it('is hidden when everything fits on one page', () => {
    const { container } = render(<Pagination page={0} totalPages={1} onPageChange={vi.fn()} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('shows a one-based page number from the zero-based API page', () => {
    render(<Pagination page={1} totalPages={5} totalElements={45} itemLabel="tasks" onPageChange={vi.fn()} />)

    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(nav).toHaveTextContent('Page 2 of 5')
    expect(nav).toHaveTextContent('45 tasks')
  })

  it('disables Previous on the first page and Next on the last', () => {
    const { rerender } = render(<Pagination page={0} totalPages={3} onPageChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()

    rerender(<Pagination page={2} totalPages={3} onPageChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('asks for the next and previous zero-based page', async () => {
    const onPageChange = vi.fn()
    render(<Pagination page={1} totalPages={3} onPageChange={onPageChange} />)

    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))

    expect(onPageChange.mock.calls).toEqual([[2], [0]])
  })
})

describe('ErrorBanner', () => {
  it('is announced as an alert and offers a retry', async () => {
    const onRetry = vi.fn()
    render(<ErrorBanner title="Could not load" message="Check your connection." onRetry={onRetry} />)

    expect(screen.getByRole('alert')).toHaveTextContent('Could not loadCheck your connection.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('has no button without onRetry', () => {
    render(<ErrorBanner message="Something went wrong." />)

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('Spinner', () => {
  it('announces its label as a status', () => {
    render(<Spinner label="Loading tasks…" />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading tasks…')
  })

  it('is hidden from screen readers when decorative', () => {
    render(<Spinner decorative />)

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

describe('Card, EmptyState, Badge and PageHeader', () => {
  it('Card is a region named by its title, with actions', () => {
    render(
      <Card title="Members" actions={<button>Add member</button>}>
        <p>Alice</p>
      </Card>,
    )

    const region = screen.getByRole('region', { name: 'Members' })
    expect(region).toHaveTextContent('Alice')
    expect(screen.getByRole('button', { name: 'Add member' })).toBeInTheDocument()
  })

  it('EmptyState explains the empty list and offers the next step', () => {
    render(<EmptyState title="No projects yet" message="Create your first project." action={<button>New project</button>} />)

    expect(screen.getByRole('heading', { name: 'No projects yet' })).toBeInTheDocument()
    expect(screen.getByText('Create your first project.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New project' })).toBeInTheDocument()
  })

  it('Badge shows its text, so colour is never the only signal', () => {
    render(<Badge tone="danger">Overdue</Badge>)

    expect(screen.getByText('Overdue')).toBeInTheDocument()
  })

  it('PageHeader renders the page h1, a back link and actions', () => {
    render(
      <MemoryRouter>
        <PageHeader
          title="Website redesign"
          description="3 members"
          back={{ to: '/projects', label: 'Projects' }}
          actions={<button>New task</button>}
        />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'Website redesign' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← Projects' })).toHaveAttribute('href', '/projects')
    expect(screen.getByRole('button', { name: 'New task' })).toBeInTheDocument()
  })
})
