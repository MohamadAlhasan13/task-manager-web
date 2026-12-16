import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { App } from '../App'
import { API_BASE_URL } from '../api/client'
import { db, SEED_IDS } from '../mocks/db'
import { server } from '../mocks/server'
import { renderWithProviders } from '../test/renderWithProviders'

const { alice, bob, carol, website, intranet } = SEED_IDS

const renderAs = (userId: string, route = '/projects') => renderWithProviders(<App />, route, { signedInAs: userId })

/** The project cards, by name. */
async function cards() {
  const list = await screen.findByRole('list', { name: 'Projects' })
  return within(list).getAllByRole('article')
}

/** The card of the named project, waiting for it to appear (lists refetch after changes). */
async function card(name: string): Promise<HTMLElement> {
  let found: HTMLElement | undefined
  await waitFor(async () => {
    found = (await cards()).find((c) => within(c).queryByRole('link', { name }))
    expect(found).toBeDefined()
  })
  return found as HTMLElement
}
const toasts = () => screen.getByRole('list', { name: 'Notifications' })

describe('Projects list', () => {
  it('shows my active projects with my role and member count, and archived ones on request', async () => {
    renderAs(alice)

    expect((await cards()).map((c) => c.textContent)).toEqual([
      expect.stringMatching(/^Mobile appMember2 members/),
      expect.stringMatching(/^Website redesignOwner2 members/),
    ])

    await userEvent.click(screen.getByRole('checkbox', { name: 'Show archived' }))

    await waitFor(async () => expect(await cards()).toHaveLength(3))
    expect(await card('Old intranet')).toHaveTextContent('Archived')
  })

  it('shows Edit and Archive only on active projects I own', async () => {
    renderAs(alice, '/projects?archived=show')

    const owned = await card('Website redesign')
    expect(within(owned).getByRole('button', { name: 'Edit Website redesign' })).toBeInTheDocument()
    expect(within(owned).getByRole('button', { name: 'Archive Website redesign' })).toBeInTheDocument()
    expect(within(await card('Mobile app')).queryByRole('button')).not.toBeInTheDocument()
    // My archived project offers only Restore.
    const archived = await card('Old intranet')
    expect(within(archived).getAllByRole('button').map((b) => b.textContent)).toEqual(['Restore'])
  })

  it('offers no Restore on an archived project I don’t own', async () => {
    renderAs(bob, '/projects?archived=show')

    expect(within(await card('Old intranet')).queryByRole('button')).not.toBeInTheDocument()
  })

  it('restores an archived project for its owner', async () => {
    renderAs(alice, '/projects?archived=show')
    await userEvent.click(within(await card('Old intranet')).getByRole('button', { name: 'Restore Old intranet' }))

    await waitFor(async () => expect(await card('Old intranet')).not.toHaveTextContent('Archived'))
    expect(within(await card('Old intranet')).getByRole('button', { name: 'Archive Old intranet' })).toBeInTheDocument()
    expect(db.projects.find((p) => p.id === intranet)?.archived).toBe(false)
    expect(toasts()).toHaveTextContent('Project “Old intranet” restored')
  })

  it('shows an empty state with a way forward', async () => {
    db.members = db.members.filter((m) => m.userId !== carol)
    renderAs(carol)

    expect(await screen.findByRole('heading', { name: 'No active projects' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'New project' })).toHaveLength(2)
  })

  it('shows a load error with Try again', async () => {
    server.use(http.get(`${API_BASE_URL}/api/projects`, () => HttpResponse.json({ message: 'Unexpected error' }, { status: 500 }), { once: true }))
    renderAs(alice)

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong on our side.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await cards()).toHaveLength(2)
  })

  it('creates a project after checking the name', async () => {
    renderAs(carol)
    await cards()

    await userEvent.click(screen.getByRole('button', { name: 'New project' }))
    const dialog = screen.getByRole('dialog', { name: 'New project' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create project' }))
    expect(within(dialog).getByLabelText('Name')).toHaveAccessibleDescription('This field is required')

    await userEvent.type(within(dialog).getByLabelText('Name'), 'Garden plan')
    await userEvent.type(within(dialog).getByLabelText('Description'), 'Spring planting')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create project' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await card('Garden plan')).toHaveTextContent('Owner1 member')
    expect(toasts()).toHaveTextContent('Project “Garden plan” created')
  })

  it('edits a project, starting from its current values', async () => {
    renderAs(alice)
    await userEvent.click(within(await card('Website redesign')).getByRole('button', { name: 'Edit Website redesign' }))

    const dialog = await screen.findByRole('dialog', { name: 'Edit project' })
    const name = await within(dialog).findByLabelText('Name')
    expect(name).toHaveValue('Website redesign')
    expect(within(dialog).getByLabelText('Description')).toHaveValue('New public website for the spring launch.')
    await userEvent.clear(name)
    await userEvent.type(name, 'Website 2.0')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await card('Website 2.0')).toBeInTheDocument()
    expect(toasts()).toHaveTextContent('Project saved')
  })

  it('refuses to overwrite a newer change and offers Reload', async () => {
    renderAs(alice)
    await userEvent.click(within(await card('Website redesign')).getByRole('button', { name: 'Edit Website redesign' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit project' })
    await within(dialog).findByLabelText('Name')
    // Someone else renames the project while the dialog is open.
    const row = db.projects.find((p) => p.id === website)!
    row.name = 'Renamed by Bob'
    row.version++

    await userEvent.type(within(dialog).getByLabelText('Description'), ' (updated)')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Changed by someone elseThis project was changed by someone else.')
    expect(row.description).toBe('New public website for the spring launch.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reload' }))
    await waitFor(() => expect(within(dialog).getByLabelText('Name')).toHaveValue('Renamed by Bob'))
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('archives a project only after confirmation', async () => {
    renderAs(alice)
    await userEvent.click(within(await card('Website redesign')).getByRole('button', { name: 'Archive Website redesign' }))

    const confirm = screen.getByRole('dialog', { name: 'Archive project?' })
    expect(within(confirm).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(db.projects.find((p) => p.id === website)?.archived).toBe(false)

    await userEvent.click(within(await card('Website redesign')).getByRole('button', { name: 'Archive Website redesign' }))
    await userEvent.click(screen.getByRole('button', { name: 'Archive project' }))

    await waitFor(async () => expect((await cards()).map((c) => c.textContent)).not.toContainEqual(expect.stringContaining('Website redesign')))
    expect(toasts()).toHaveTextContent('Project “Website redesign” archived')
  })
})

describe('Project page header', () => {
  it('shows the owner, the members and the project links', async () => {
    renderAs(bob, `/projects/${website}`)

    expect(await screen.findByRole('heading', { level: 1, name: 'Website redesign' })).toBeInTheDocument()
    expect(await screen.findByText(/Owner: Alice Owner · Members: Alice Owner, Bob Member/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', `/projects/${website}/dashboard`)
    // Bob is a member, not the owner.
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  })

  it('tells an outsider the project was not found', async () => {
    renderAs(carol, `/projects/${website}`)

    expect(await screen.findByRole('heading', { name: 'Project not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to projects' })).toHaveAttribute('href', '/projects')
  })

  it('marks an archived project and offers no changes', async () => {
    renderAs(alice, `/projects/${intranet}`)

    const heading = await screen.findByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent(/^Old intranet\s*Archived$/)
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Members' }))
    const dialog = screen.getByRole('dialog', { name: 'Members of Old intranet' })
    await within(dialog).findByText('Bob Member')
    expect(within(dialog).queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument()
    expect(within(dialog).queryByLabelText('Email of an existing user')).not.toBeInTheDocument()
    expect(dialog).toHaveTextContent('This project is archived')
  })

  it('lets the owner restore an archived project from its page', async () => {
    renderAs(alice, `/projects/${intranet}`)
    expect(await screen.findByText(/nothing can be changed until you restore it/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Restore' }))

    expect(await screen.findByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Old intranet$/)
    expect(screen.queryByRole('button', { name: 'Restore' })).not.toBeInTheDocument()
    expect(toasts()).toHaveTextContent('Project “Old intranet” restored')
  })

  it('shows a member of an archived project no Restore', async () => {
    renderAs(bob, `/projects/${intranet}`)

    expect(await screen.findByText(/nothing can be changed unless the owner restores it/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Restore' })).not.toBeInTheDocument()
  })
})

describe('Members panel', () => {
  async function openMembers(userId: string) {
    renderAs(userId, `/projects/${website}`)
    await userEvent.click(await screen.findByRole('button', { name: 'Members' }))
    const dialog = screen.getByRole('dialog', { name: 'Members of Website redesign' })
    await within(dialog).findByRole('list', { name: 'Members' })
    return dialog
  }

  const memberNames = (dialog: HTMLElement) =>
    within(within(dialog).getByRole('list', { name: 'Members' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent)

  it('lists the owner first; a member can only read it', async () => {
    const dialog = await openMembers(bob)

    expect(memberNames(dialog)).toEqual(['Alice Owneralice@example.comOwner', 'Bob Memberbob@example.com'])
    expect(within(dialog).queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Add member' })).not.toBeInTheDocument()
  })

  it('lets the owner add an existing user by email, with clear errors', async () => {
    const dialog = await openMembers(alice)
    const email = within(dialog).getByLabelText('Email of an existing user')

    await userEvent.type(email, 'nobody@example.com')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add member' }))
    await waitFor(() => expect(email).toHaveAccessibleDescription('No user with this email'))

    await userEvent.clear(email)
    await userEvent.type(email, 'bob@example.com')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add member' }))
    await waitFor(() => expect(email).toHaveAccessibleDescription('User is already a member of this project'))

    await userEvent.clear(email)
    await userEvent.type(email, 'carol@example.com')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add member' }))

    await waitFor(() => expect(memberNames(dialog)).toContain('Carol Outsidercarol@example.comRemove'))
    expect(email).toHaveValue('')
    expect(email).toHaveFocus()
    expect(toasts()).toHaveTextContent('Carol Outsider added to the project')
  })

  it('asks before removing a member, then unassigns their tasks', async () => {
    const dialog = await openMembers(alice)
    expect(db.tasks.some((t) => t.projectId === website && t.assigneeId === bob)).toBe(true)

    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove Bob Member' }))
    const confirm = screen.getByRole('dialog', { name: 'Remove member?' })
    expect(confirm).toHaveTextContent('Tasks assigned to them become unassigned.')
    expect(within(confirm).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await userEvent.click(within(confirm).getByRole('button', { name: 'Remove member' }))

    const members = await screen.findByRole('dialog', { name: 'Members of Website redesign' })
    await waitFor(() => expect(memberNames(members)).toEqual(['Alice Owneralice@example.comOwner']))
    expect(toasts()).toHaveTextContent('Bob Member removed from the project')
    expect(db.tasks.some((t) => t.projectId === website && t.assigneeId === bob)).toBe(false)
    // The page header follows.
    await userEvent.keyboard('{Escape}')
    expect(await screen.findByText(/Members: Alice Owner(?!,)/)).toBeInTheDocument()
  })
})
