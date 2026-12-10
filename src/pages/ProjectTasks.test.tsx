import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { App } from '../App'
import { filterQuery, parseTaskFilters } from '../features/tasks/useTaskFilters'
import { db, SEED_IDS } from '../mocks/db'
import { renderWithProviders } from '../test/renderWithProviders'

const { alice, bob, carol, carolNotes, website, intranet } = SEED_IDS
const projectUrl = (query = '') => `/projects/${website}${query}`

const renderAs = (userId: string, route = projectUrl()) => renderWithProviders(<App />, route, { signedInAs: userId })

/** Task titles in the list, in order. */
async function listedTitles() {
  const table = await screen.findByRole('table', { name: 'Tasks' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)
}

const waitForTitles = (expected: string[]) => waitFor(async () => expect(await listedTitles()).toEqual(expected))
const toasts = () => screen.getByRole('list', { name: 'Notifications' })
const dbTask = (title: string) => db.tasks.find((t) => t.title === title)!

describe('Task filters in the URL', () => {
  it('reads filters, ignores unknown values and builds the API query', () => {
    const filters = parseTaskFilters(new URLSearchParams('q=+page+&status=DONE&priority=nope&assignee=none&sort=dueDate,asc&page=3&view=board'))
    expect(filters).toEqual({ q: 'page', status: 'DONE', priority: undefined, assigneeId: 'none', sort: 'dueDate,asc', page: 2, view: 'board' })
    expect(filterQuery(filters)).toEqual({ q: 'page', status: 'DONE', assigneeId: 'none', sort: 'dueDate,asc' })
    expect(parseTaskFilters(new URLSearchParams('page=-1&sort=title'))).toMatchObject({ page: 0, sort: 'createdAt,desc', view: 'list' })
  })
})

describe('Task list', () => {
  it('shows ten tasks a page, newest first, with paging', async () => {
    renderAs(bob)

    expect(await listedTitles()).toHaveLength(10)
    expect((await listedTitles())[0]).toBe('Redirect old URLs')
    const paging = screen.getByRole('navigation', { name: 'Pagination' })
    expect(paging).toHaveTextContent('25 tasks')
    expect(paging).toHaveTextContent('Page 1 of 3')

    await userEvent.click(within(paging).getByRole('button', { name: 'Next' }))
    await userEvent.click(within(paging).getByRole('button', { name: 'Next' }))

    await waitFor(async () => expect(await listedTitles()).toHaveLength(5))
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Page 3 of 3')
    expect((await listedTitles())[4]).toBe('Write the README')
  })

  it('opens with the filters from the URL and shows them in the controls', async () => {
    renderAs(bob, projectUrl('?status=DONE&priority=HIGH&sort=dueDate,asc'))

    await waitForTitles(['Set up the CI pipeline', 'Staging deployment'].reverse())
    expect(screen.getByLabelText('Status')).toHaveValue('DONE')
    expect(screen.getByLabelText('Priority')).toHaveValue('HIGH')
    expect(screen.getByLabelText('Sort')).toHaveValue('dueDate,asc')
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })

  it('goes back to page 1 when a filter changes', async () => {
    renderAs(bob, projectUrl('?page=2'))
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Page 2 of 3'))

    await userEvent.selectOptions(screen.getByLabelText('Status'), 'To do')

    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Page 1 of 2'))
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('15 tasks')
  })

  it('searches titles as you type, and finds unassigned tasks', async () => {
    renderAs(bob)
    await listedTitles()

    await userEvent.type(screen.getByLabelText('Search'), 'page')
    await waitForTitles(['Team page photos', 'Search page', 'Review copy on About page', 'Create 404 page', 'Design the home page'])

    await userEvent.selectOptions(screen.getByLabelText('Assignee'), 'Unassigned')
    await waitForTitles(['Search page'])
    expect(screen.getByLabelText('Search')).toHaveValue('page')
  })

  it('explains an empty result and clears the filters', async () => {
    renderAs(bob, projectUrl('?q=zebra&priority=LOW'))

    expect(await screen.findByRole('heading', { name: 'No tasks match these filters' })).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0])

    await waitFor(async () => expect(await listedTitles()).toHaveLength(10))
    expect(screen.getByLabelText('Search')).toHaveValue('')
    expect(screen.getByLabelText('Priority')).toHaveValue('')
  })

  it('moves a page past the end to the last page', async () => {
    renderAs(bob, projectUrl('?page=9'))

    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Page 3 of 3'))
  })

  it('marks overdue tasks in words', async () => {
    renderAs(bob, projectUrl('?q=Fix login'))

    const row = (await screen.findByRole('link', { name: 'Fix login redirect' })).closest('tr')!
    expect(row).toHaveTextContent('Overdue')
  })
})

describe('Changing a task status', () => {
  it('is offered to the owner for every task, and to a member only for their own tasks', async () => {
    renderAs(bob, projectUrl('?q=the'))
    await screen.findByRole('link', { name: 'Write the README' })

    expect(screen.getByRole('combobox', { name: 'Status of Write the README' })).toBeInTheDocument()
    // Assigned to Alice: Bob only sees the status.
    expect(screen.queryByRole('combobox', { name: 'Status of Design the home page' })).not.toBeInTheDocument()
    const aliceRow = screen.getByRole('link', { name: 'Design the home page' }).closest('tr')!
    expect(aliceRow).toHaveTextContent('In progress')
  })

  it('saves the new status and confirms it', async () => {
    renderAs(alice, projectUrl('?q=README'))

    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Status of Write the README' }), 'Done')

    await waitFor(() => expect(toasts()).toHaveTextContent('“Write the README” is now done'))
    expect(dbTask('Write the README').status).toBe('DONE')
    expect(screen.getByRole('combobox', { name: 'Status of Write the README' })).toHaveValue('DONE')
  })

  it('does not overwrite a newer change: it shows the latest status instead', async () => {
    renderAs(alice, projectUrl('?q=README'))
    const control = await screen.findByRole('combobox', { name: 'Status of Write the README' })
    // Bob moves the task meanwhile.
    const task = dbTask('Write the README')
    task.status = 'IN_PROGRESS'
    task.version++

    await userEvent.selectOptions(control, 'Done')

    await waitFor(() => expect(toasts()).toHaveTextContent('Someone else changed this task. The latest version is now shown.'))
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Status of Write the README' })).toHaveValue('IN_PROGRESS'))
    expect(task.status).toBe('IN_PROGRESS')
  })
})

describe('Board view', () => {
  it('shows one column per status with counts, and moves a card with its status control', async () => {
    renderAs(alice, projectUrl('?view=board'))

    const columns = ['To do (15)', 'In progress (5)', 'Done (5)']
    for (const name of columns) expect(await screen.findByRole('heading', { name })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Board' })).toBeChecked()

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Status of Write the README' }), 'Done')

    expect(await screen.findByRole('heading', { name: 'Done (6)' })).toBeInTheDocument()
    const done = screen.getByRole('region', { name: 'Done (6)' })
    expect(within(done).getByRole('link', { name: 'Write the README' })).toBeInTheDocument()
    expect(toasts()).toHaveTextContent('“Write the README” is now done')
  })

  it('uses the same filters as the list', async () => {
    renderAs(alice, projectUrl('?view=board&status=IN_PROGRESS&assignee=' + bob))

    const column = await screen.findByRole('region', { name: 'In progress (2)' })
    expect(within(column).getAllByRole('listitem').map((item) => within(item).getByRole('link').textContent)).toEqual([
      'Team page photos',
      'Migrate blog posts',
    ])
    expect(screen.queryByRole('region', { name: /To do/ })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: 'List' }))
    await waitForTitles(['Team page photos', 'Migrate blog posts'])
  })
})

describe('New task', () => {
  it('is only offered to the owner of an active project', async () => {
    renderAs(bob)
    await listedTitles()
    expect(screen.queryByRole('button', { name: 'New task' })).not.toBeInTheDocument()
  })

  it('shows an archived project read-only', async () => {
    renderAs(alice, `/projects/${intranet}`)

    await screen.findByRole('heading', { level: 1, name: /Old intranet/ })
    expect(await listedTitles()).toEqual(['Export old documents'])
    // Alice owns the project, but an archived project can't change: no status control, no New task.
    expect(screen.queryByRole('combobox', { name: /Status of/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Export old documents' }).closest('tr')).toHaveTextContent('Done')
    expect(screen.queryByRole('button', { name: 'New task' })).not.toBeInTheDocument()
  })

  it('invites the owner of an empty project to add the first task', async () => {
    renderAs(carol, `/projects/${carolNotes}`)

    expect(await screen.findByRole('heading', { name: 'No tasks yet' })).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'New task' })[1])
    expect(screen.getByRole('dialog', { name: 'New task' })).toBeInTheDocument()
  })

  it('creates a task with an assignee, priority and due date', async () => {
    renderAs(alice)
    await listedTitles()
    await waitFor(() => expect(screen.getByLabelText('Assignee')).toHaveTextContent('Bob Member'))

    await userEvent.click(screen.getByRole('button', { name: 'New task' }))
    const dialog = screen.getByRole('dialog', { name: 'New task' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create task' }))
    expect(within(dialog).getByLabelText('Title')).toHaveAccessibleDescription('This field is required')
    expect(within(dialog).getByLabelText('Title')).toHaveFocus()

    await userEvent.type(within(dialog).getByLabelText('Title'), 'Write release notes')
    await userEvent.selectOptions(within(dialog).getByLabelText('Assignee'), 'Bob Member')
    await userEvent.selectOptions(within(dialog).getByLabelText('Priority'), 'High')
    await userEvent.type(within(dialog).getByLabelText('Due date'), '2027-01-15')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create task' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(toasts()).toHaveTextContent('Task “Write release notes” created')
    await waitFor(async () => expect((await listedTitles())[0]).toBe('Write release notes'))
    const row = screen.getByRole('link', { name: 'Write release notes' }).closest('tr')!
    expect(row).toHaveTextContent(/Write release notes.*To do.*High.*Bob Member.*Jan 15, 2027/)
    expect(dbTask('Write release notes')).toMatchObject({ assigneeId: bob, priority: 'HIGH', dueDate: '2027-01-15' })
  })
})
