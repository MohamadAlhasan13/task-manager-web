import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { App } from '../App'
import { db, SEED_IDS, todayUtc } from '../mocks/db'
import { renderWithProviders } from '../test/renderWithProviders'

const { alice, carol, carolNotes, website } = SEED_IDS
const dashboardUrl = (projectId: string) => `/projects/${projectId}/dashboard`
const renderDashboard = (userId: string, projectId: string = website) =>
  renderWithProviders(<App />, dashboardUrl(projectId), { signedInAs: userId })

const tileValues = async () =>
  within(await screen.findByRole('list', { name: 'Tasks by status' }))
    .getAllByRole('link')
    .map((link) => link.textContent)

const titlesIn = (name: string) =>
  within(screen.getByRole('list', { name }))
    .getAllByRole('listitem')
    .map((item) => within(item).getAllByRole('link')[0].textContent)

describe('Project dashboard', () => {
  it('shows counts by status, overdue tasks and my open tasks', async () => {
    renderDashboard(alice)

    expect(await screen.findByRole('heading', { level: 1, name: 'Website redesign · Dashboard' })).toBeInTheDocument()
    expect(await tileValues()).toEqual(['To do15Show these tasks', 'In progress5Show these tasks', 'Done5Show these tasks'])
    expect(screen.getByText('5 of 25 tasks done.')).toBeInTheDocument()

    expect(screen.getByRole('heading', { name: 'Overdue (4)' })).toBeInTheDocument()
    expect(titlesIn('Overdue')).toEqual(['Search page', 'Design the home page', 'Fix login redirect', 'Migrate blog posts'])

    expect(screen.getByRole('heading', { name: 'Assigned to me (6)' })).toBeInTheDocument()
    expect(titlesIn('Assigned to me')).toEqual([
      'Design the home page',
      'Mobile navigation',
      'Review copy on About page',
      'Performance budget',
      'Launch checklist',
      'Write privacy policy',
    ])
    expect(screen.getByRole('link', { name: '← Website redesign' })).toHaveAttribute('href', `/projects/${website}`)
  })

  it('says so when there is nothing to show', async () => {
    renderDashboard(carol, carolNotes)

    expect(await screen.findByText('No tasks yet.')).toBeInTheDocument()
    expect(await tileValues()).toEqual(['To do0Show these tasks', 'In progress0Show these tasks', 'Done0Show these tasks'])
    expect(screen.getByText('Nothing overdue.')).toBeInTheDocument()
    expect(screen.getByText('Nothing assigned to you.')).toBeInTheDocument()
  })

  it('tells an outsider the project was not found', async () => {
    renderDashboard(carol)

    expect(await screen.findByRole('heading', { name: 'Project not found' })).toBeInTheDocument()
  })

  it('says how many are shown when a list is longer than the API sends', async () => {
    const past = new Date(`${todayUtc()}T00:00:00Z`)
    past.setUTCDate(past.getUTCDate() - 30)
    const template = db.tasks.find((t) => t.title === 'Search page')!
    for (let i = 0; i < 60; i++) {
      db.tasks.push({ ...template, id: crypto.randomUUID(), title: `Old task ${i}`, dueDate: past.toISOString().slice(0, 10) })
    }
    renderDashboard(alice)

    expect(await screen.findByRole('heading', { name: 'Overdue (64)' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').filter((item) => item.closest('[aria-label="Overdue"]'))).toHaveLength(50)
    expect(screen.getByText('Showing 50 of 64.')).toBeInTheDocument()
  })

  it('opens the list filtered by a status from its tile', async () => {
    renderDashboard(alice)

    await userEvent.click(await screen.findByRole('link', { name: /^In progress5/ }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Website redesign' })).toBeInTheDocument()
    expect(await screen.findByLabelText('Status')).toHaveValue('IN_PROGRESS')
  })

  it('is up to date after a task changes elsewhere in the app', async () => {
    renderDashboard(alice)
    await screen.findByRole('heading', { name: 'Assigned to me (6)' })

    await userEvent.click(within(screen.getByRole('list', { name: 'Overdue' })).getByRole('link', { name: 'Design the home page' }))
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Status of Design the home page' }), 'Done')
    await waitFor(() => expect(screen.getByRole('list', { name: 'Notifications' })).toHaveTextContent('is now done'))
    await userEvent.click(screen.getByRole('link', { name: '← Website redesign' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Dashboard' }))

    expect(await screen.findByRole('heading', { name: 'Overdue (3)' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Assigned to me (5)' })).toBeInTheDocument()
    expect(await tileValues()).toEqual(['To do15Show these tasks', 'In progress4Show these tasks', 'Done6Show these tasks'])
  })
})
