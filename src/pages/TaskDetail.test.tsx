import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { App } from '../App'
import { db, SEED_IDS } from '../mocks/db'
import { renderWithProviders } from '../test/renderWithProviders'

const { alice, bob, carol, website } = SEED_IDS
const taskId = (title: string) => db.tasks.find((t) => t.title === title)!.id
const dbTask = (id: string) => db.tasks.find((t) => t.id === id)

const renderTask = (userId: string, title: string) => {
  const id = taskId(title)
  renderWithProviders(<App />, `/tasks/${id}`, { signedInAs: userId })
  return id
}

const toasts = () => screen.getByRole('list', { name: 'Notifications' })
const details = () => screen.getByRole('region', { name: 'Details' })
const detail = (term: string) => within(details()).getByText(term, { selector: 'dt' }).nextElementSibling as HTMLElement

describe('Task page', () => {
  it('shows the task, its details and its comments', async () => {
    renderTask(bob, 'Write the README')

    expect(await screen.findByRole('heading', { level: 1, name: 'Write the README' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: '← Website redesign' })).toHaveAttribute('href', `/projects/${website}`)
    expect(detail('Priority')).toHaveTextContent('Medium')
    expect(detail('Assignee')).toHaveTextContent('Bob Member')
    expect(details()).toHaveTextContent('Details for “Write the README”.')
    // Bob is the assignee: he may change the status, but not edit or delete (owner only).
    expect(await screen.findByRole('combobox', { name: 'Status of Write the README' })).toHaveValue('TODO')
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()

    const comments = await screen.findByRole('list', { name: 'Comments' })
    expect(screen.getByRole('heading', { name: 'Comments (2)' })).toBeInTheDocument()
    expect(within(comments).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringMatching(/^Alice Owner · .*Please include the setup steps\.$/),
      expect.stringMatching(/^Bob Member · .*On it, draft by Friday\.$/),
    ])
  })

  it('shows the status as text to a member who is not the assignee', async () => {
    renderTask(bob, 'Design the home page')

    await screen.findByRole('heading', { level: 1, name: 'Design the home page' })
    await waitFor(() => expect(detail('Status')).toHaveTextContent('In progress'))
    expect(screen.queryByRole('combobox', { name: /Status of/ })).not.toBeInTheDocument()
    expect(detail('Due date')).toHaveTextContent('Overdue')
  })

  it('tells an outsider, or anyone after a delete, that the task was not found', async () => {
    renderTask(carol, 'Write the README')

    expect(await screen.findByRole('heading', { name: 'Task not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to projects' })).toHaveAttribute('href', '/projects')
  })

  it('shows a task of an archived project read-only', async () => {
    renderTask(alice, 'Export old documents')

    await screen.findByRole('heading', { level: 1, name: 'Export old documents' })
    expect(await screen.findByText('This project is archived, so no new comments can be added.')).toBeInTheDocument()
    await waitFor(() => expect(detail('Status')).toHaveTextContent('Done'))
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Add a comment')).not.toBeInTheDocument()
  })

  it('opens from the project list', async () => {
    renderWithProviders(<App />, `/projects/${website}?q=README`, { signedInAs: bob })

    await userEvent.click(await screen.findByRole('link', { name: 'Write the README' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Write the README' })).toBeInTheDocument()
  })
})

describe('Comments', () => {
  it('adds a comment at the end and keeps its line breaks', async () => {
    renderTask(bob, 'Write the README')
    const field = await screen.findByLabelText('Add a comment')

    await userEvent.click(screen.getByRole('button', { name: 'Comment' }))
    expect(field).toHaveAccessibleDescription('This field is required')
    expect(field).toHaveFocus()

    await userEvent.type(field, 'First line{Enter}Second line')
    await userEvent.click(screen.getByRole('button', { name: 'Comment' }))

    expect(await screen.findByRole('heading', { name: 'Comments (3)' })).toBeInTheDocument()
    const items = within(screen.getByRole('list', { name: 'Comments' })).getAllByRole('listitem')
    expect(items[2]).toHaveTextContent(/^Bob Member · .*First line\s*Second line$/)
    expect(within(items[2]).getByText(/First line/).textContent).toBe('First line\nSecond line')
    expect(field).toHaveValue('')
  })
})

describe('Editing a task', () => {
  async function openEdit() {
    const id = renderTask(alice, 'Write the README')
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    return { id, dialog: screen.getByRole('dialog', { name: 'Edit task' }) }
  }

  it('starts from the current values and saves changes, clearing emptied fields', async () => {
    const { id, dialog } = await openEdit()
    const title = within(dialog).getByLabelText('Title')
    expect(title).toHaveValue('Write the README')
    expect(title).toHaveFocus()
    expect(within(dialog).getByLabelText('Assignee')).toHaveValue(bob)
    expect(within(dialog).getByLabelText('Priority')).toHaveValue('MEDIUM')

    await userEvent.clear(title)
    await userEvent.type(title, 'Write the README and CONTRIBUTING')
    await userEvent.selectOptions(within(dialog).getByLabelText('Assignee'), 'Unassigned')
    await userEvent.clear(within(dialog).getByLabelText('Due date'))
    await userEvent.clear(within(dialog).getByLabelText('Description'))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Write the README and CONTRIBUTING' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(toasts()).toHaveTextContent('Task saved')
    expect(detail('Assignee')).toHaveTextContent('Unassigned')
    expect(detail('Due date')).toHaveTextContent('No due date')
    expect(details()).toHaveTextContent('No description.')
    expect(dbTask(id)).toMatchObject({ assigneeId: null, dueDate: null, description: null, version: 1 })
  })

  it('refuses to overwrite a newer change and reloads the latest values', async () => {
    const { id, dialog } = await openEdit()
    // Someone else renames the task while the dialog is open.
    const row = dbTask(id)!
    row.title = 'README (renamed by Bob)'
    row.version++

    await userEvent.selectOptions(within(dialog).getByLabelText('Priority'), 'High')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Changed by someone else')
    expect(row.priority).toBe('MEDIUM')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reload' }))

    await waitFor(() => expect(within(dialog).getByLabelText('Title')).toHaveValue('README (renamed by Bob)'))
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
    expect(within(dialog).getByLabelText('Priority')).toHaveValue('MEDIUM')

    await userEvent.selectOptions(within(dialog).getByLabelText('Priority'), 'High')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(row.priority).toBe('HIGH'))
    expect(row.title).toBe('README (renamed by Bob)')
  })
})

describe('Deleting a task', () => {
  it('asks first, then deletes the task and its comments and returns to the project', async () => {
    const id = renderTask(alice, 'Write the README')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))

    const confirm = screen.getByRole('dialog', { name: 'Delete task?' })
    expect(confirm).toHaveTextContent('Its comments are deleted too.')
    expect(within(confirm).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(dbTask(id)).toBeDefined()

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete task' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Website redesign' })).toBeInTheDocument()
    expect(toasts()).toHaveTextContent('Task “Write the README” deleted')
    expect(dbTask(id)).toBeUndefined()
    expect(db.comments.filter((c) => c.taskId === id)).toEqual([])
    expect(await screen.findByRole('navigation', { name: 'Pagination' })).toHaveTextContent('24 tasks')
  })
})
