import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './Button'
import { ConfirmDialog } from './ConfirmDialog'
import { Dialog } from './Dialog'
import { TextField } from './TextField'

function DialogHarness({ preventClose = false }: { preventClose?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="New project"
        preventClose={preventClose}
        footer={<Button onClick={() => setOpen(false)}>Create</Button>}
      >
        <TextField label="Name" />
      </Dialog>
    </>
  )
}

describe('Dialog', () => {
  it('renders nothing while closed', () => {
    render(<DialogHarness />)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('is a modal dialog named by its title, and focuses the first field in its content', async () => {
    render(<DialogHarness />)
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))

    const dialog = screen.getByRole('dialog', { name: 'New project' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByLabelText('Name')).toHaveFocus()
  })

  it('closes on Escape and returns focus to the button that opened it', async () => {
    render(<DialogHarness />)
    const opener = screen.getByRole('button', { name: 'Open' })
    await userEvent.click(opener)

    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('keeps Tab focus inside the dialog', async () => {
    render(<DialogHarness />)
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    const close = screen.getByRole('button', { name: 'Close dialog' })
    const create = screen.getByRole('button', { name: 'Create' })

    expect(screen.getByLabelText('Name')).toHaveFocus()
    await userEvent.tab()
    expect(create).toHaveFocus()
    await userEvent.tab() // wraps to the first control
    expect(close).toHaveFocus()
    await userEvent.tab({ shift: true }) // wraps backwards to the last control
    expect(create).toHaveFocus()
  })

  it('closes on a backdrop click but not on a click inside', async () => {
    render(<DialogHarness />)
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))

    await userEvent.click(screen.getByLabelText('Name'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('dialog').parentElement as HTMLElement)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('cannot be closed by Escape or the backdrop while preventClose is set', async () => {
    render(<DialogHarness preventClose />)
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))

    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('dialog').parentElement as HTMLElement)

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close dialog' })).toBeDisabled()
  })

  it('locks page scrolling while open and restores it after', async () => {
    render(<DialogHarness />)
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(document.body.style.overflow).toBe('hidden')

    await userEvent.keyboard('{Escape}')
    expect(document.body.style.overflow).toBe('')
  })
})

describe('ConfirmDialog', () => {
  function renderConfirm(props: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(
      <ConfirmDialog
        open
        title="Delete task?"
        message="This cannot be undone."
        confirmLabel="Delete task"
        onConfirm={onConfirm}
        onCancel={onCancel}
        {...props}
      />,
    )
    return { onConfirm, onCancel }
  }

  it('starts with focus on Cancel so Enter never deletes by accident', async () => {
    const { onConfirm, onCancel } = renderConfirm()

    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('shows the message and calls onConfirm', async () => {
    const { onConfirm } = renderConfirm()

    expect(screen.getByRole('dialog', { name: 'Delete task?' })).toHaveTextContent('This cannot be undone.')
    await userEvent.click(screen.getByRole('button', { name: 'Delete task' }))
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it('blocks both buttons and Escape while busy', async () => {
    const { onConfirm, onCancel } = renderConfirm({ busy: true })

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Delete task' })).toHaveAttribute('aria-busy', 'true')
    await userEvent.keyboard('{Escape}')
    expect(onCancel).not.toHaveBeenCalled()
    expect(onConfirm).not.toHaveBeenCalled()
  })
})
