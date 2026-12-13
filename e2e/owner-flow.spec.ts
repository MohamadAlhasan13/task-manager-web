import { expect, test } from '@playwright/test'
import { createUser, dueIn } from './support/api.ts'
import { notifications, signIn } from './support/ui.ts'

/**
 * The main journey from the requirements, all through the screens: an owner creates a project,
 * adds a member, plans tasks, moves them along, discusses one, reads the dashboard, and archives
 * and restores the project.
 */
test('an owner runs a project from start to archive', async ({ page }) => {
  const owner = await createUser('Owner')
  const member = await createUser('Member')
  const projectName = `Launch ${Date.now().toString(36)}`
  await signIn(page, owner)

  // Create the project.
  await page.getByRole('button', { name: 'New project' }).first().click()
  const projectDialog = page.getByRole('dialog')
  await projectDialog.getByLabel('Name').fill(projectName)
  await projectDialog.getByLabel('Description').fill('Made by the e2e test.')
  await projectDialog.getByRole('button', { name: 'Create project' }).click()
  await page.getByRole('link', { name: `Open ${projectName}` }).click()
  await expect(page.getByRole('heading', { name: projectName })).toBeVisible()

  // Add a member: an unknown email first, then the real one.
  await page.getByRole('button', { name: 'Members' }).click()
  const membersDialog = page.getByRole('dialog', { name: `Members of ${projectName}` })
  const emailField = membersDialog.getByLabel('Email of an existing user')
  await emailField.fill('nobody-here@example.com')
  await membersDialog.getByRole('button', { name: 'Add member' }).click()
  await expect(membersDialog.getByText(/no user/i)).toBeVisible()
  await emailField.fill(member.email)
  await membersDialog.getByRole('button', { name: 'Add member' }).click()
  await expect(membersDialog.getByRole('list', { name: 'Members' })).toContainText(member.name)
  await page.keyboard.press('Escape')

  // Two tasks: one for the member, overdue; one unassigned with the defaults.
  await page.getByRole('button', { name: 'New task' }).first().click()
  let taskDialog = page.getByRole('dialog')
  await taskDialog.getByLabel('Title').fill('Write the release notes')
  await taskDialog.getByLabel('Assignee').selectOption({ label: member.name })
  await taskDialog.getByLabel('Priority').selectOption('HIGH')
  await taskDialog.getByLabel('Due date').fill(dueIn(-2))
  await taskDialog.getByRole('button', { name: 'Create task' }).click()
  await expect(notifications(page)).toContainText('Task “Write the release notes” created')

  await page.getByRole('button', { name: 'New task' }).first().click()
  taskDialog = page.getByRole('dialog')
  await taskDialog.getByLabel('Title').fill('Book the venue')
  await taskDialog.getByRole('button', { name: 'Create task' }).click()
  await expect(notifications(page)).toContainText('Task “Book the venue” created')

  const releaseRow = page.getByRole('row', { name: /Write the release notes/ })
  await expect(releaseRow).toContainText('Overdue')
  await expect(page.getByRole('row', { name: /Book the venue/ })).toContainText('Medium')

  // Move one along from the list, then filter by status.
  await page.getByLabel('Status of Book the venue').selectOption('IN_PROGRESS')
  await expect(notifications(page)).toContainText('“Book the venue” is now in progress')
  await page.getByLabel('Status', { exact: true }).selectOption('IN_PROGRESS')
  await expect(page.getByRole('row', { name: /Book the venue/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /Write the release notes/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear filters' }).click()

  // Open a task, edit it, and comment.
  await page.getByRole('link', { name: 'Write the release notes' }).click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const editDialog = page.getByRole('dialog', { name: 'Edit task' })
  await editDialog.getByLabel('Description').fill('Cover every change since 1.0.')
  await editDialog.getByRole('button', { name: 'Save' }).click()
  await expect(notifications(page)).toContainText('Task saved')
  await expect(page.getByText('Cover every change since 1.0.')).toBeVisible()

  await page.getByLabel('Add a comment').fill('Draft is in the shared folder.')
  await page.getByRole('button', { name: 'Comment' }).click()
  await expect(page.getByRole('heading', { name: 'Comments (1)' })).toBeVisible()
  await page.getByRole('button', { name: /^Edit your comment/ }).click()
  await page.getByLabel('Edit comment').fill('Draft is in the team folder.')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Draft is in the team folder.')).toBeVisible()
  await expect(page.getByText(/· edited/)).toBeVisible()

  // The dashboard agrees.
  await page.getByRole('link', { name: `← ${projectName}` }).click()
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByText('0 of 2 tasks done.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Overdue (1)' })).toBeVisible()

  // Archive: read-only. Restore: editable again.
  await page.getByRole('link', { name: 'Projects', exact: true }).click()
  await page.getByRole('button', { name: `Archive ${projectName}` }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Archive project' }).click()
  await expect(page.getByRole('link', { name: `Open ${projectName}` })).toHaveCount(0)
  // Kept in the URL, so it turns on a moment after the click.
  await page.getByLabel('Show archived').click()
  await expect(page.getByLabel('Show archived')).toBeChecked()
  await page.getByRole('link', { name: `Open ${projectName}` }).click()
  await expect(page.getByText('This project is archived')).toBeVisible()
  await expect(page.getByRole('button', { name: 'New task' })).toHaveCount(0)
  await expect(page.getByLabel('Status of Book the venue')).toHaveCount(0)

  await page.getByRole('button', { name: 'Restore' }).click()
  await expect(notifications(page)).toContainText(`Project “${projectName}” restored`)
  await expect(page.getByRole('button', { name: 'New task' }).first()).toBeVisible()
})
