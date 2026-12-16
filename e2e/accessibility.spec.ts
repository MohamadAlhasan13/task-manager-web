import { expect, test } from '@playwright/test'
import { addMember, archiveProject, createProject, createTask, createUser, dueIn } from './support/api.ts'
import { expectAccessible } from './support/axe.ts'
import { signIn } from './support/ui.ts'

/** Every screen and the main dialogs, with real data in them, checked by axe-core. */

test('sign-in and registration', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByText('API connected')).toBeVisible()
  await expectAccessible(page, 'the login page')

  await page.getByRole('button', { name: 'Sign in' }).click() // shows the field errors
  await expectAccessible(page, 'the login page with errors')

  await page.goto('/register')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expectAccessible(page, 'the registration page with errors')
})

test('project, task and dashboard screens', async ({ page }) => {
  const owner = await createUser('Owner')
  const member = await createUser('Member')
  const project = await createProject(owner, `Audit ${Date.now().toString(36)}`, 'Checked by axe-core.')
  await addMember(owner, project, member)
  const task = await createTask(owner, project, {
    title: 'Overdue and assigned',
    assigneeId: owner.id,
    priority: 'HIGH',
    dueDate: dueIn(-1),
  })
  await createTask(owner, project, { title: 'Plain task' })
  const archived = await createProject(owner, `Old ${Date.now().toString(36)}`)
  await archiveProject(owner, archived)

  await signIn(page, owner)
  await expect(page.getByRole('link', { name: `Open ${project.name}` })).toBeVisible()
  await expectAccessible(page, 'the projects list')

  await page.getByRole('button', { name: 'New project' }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Create project' }).click() // field errors
  await expectAccessible(page, 'the new project dialog with errors')
  await page.keyboard.press('Escape')

  // Kept in the URL, so it turns on a moment after the click.
  await page.getByLabel('Show archived').click()
  await expect(page.getByLabel('Show archived')).toBeChecked()
  await expect(page.getByRole('link', { name: `Open ${archived.name}` })).toBeVisible()
  await expectAccessible(page, 'the projects list with archived projects')

  await page.getByRole('link', { name: `Open ${project.name}` }).click()
  await expect(page.getByRole('row', { name: /Overdue and assigned/ })).toBeVisible()
  await expectAccessible(page, 'the project page (list)')

  // The view is kept in the URL too, so it switches a moment after the click.
  await page.getByRole('radio', { name: 'Board' }).click()
  await expect(page.getByRole('radio', { name: 'Board' })).toBeChecked()
  await expect(page.getByRole('heading', { name: /^To do/ })).toBeVisible()
  await expectAccessible(page, 'the project page (board)')

  await page.getByRole('button', { name: 'Members' }).click()
  await expect(page.getByRole('dialog').getByRole('list', { name: 'Members' })).toContainText(member.name)
  await expectAccessible(page, 'the members dialog')
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'New task' }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Create task' }).click()
  await expectAccessible(page, 'the new task dialog with errors')
  await page.keyboard.press('Escape')

  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Overdue (1)' })).toBeVisible()
  await expectAccessible(page, 'the dashboard')

  await page.getByRole('link', { name: `← ${project.name}` }).click()
  await page.getByRole('link', { name: 'Overdue and assigned' }).first().click()
  await expect(page).toHaveURL(`/tasks/${task.id}`)
  await page.getByLabel('Add a comment').fill('A comment for the audit.')
  await page.getByRole('button', { name: 'Comment' }).click()
  await expect(page.getByRole('heading', { name: 'Comments (1)' })).toBeVisible()
  await expectAccessible(page, 'the task page')

  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Edit task' })).toBeVisible()
  await expectAccessible(page, 'the edit task dialog')
  await page.keyboard.press('Escape')

  await page.getByRole('link', { name: 'Profile' }).click()
  await expect(page.getByRole('region', { name: 'Your account' })).toContainText(owner.email)
  await expectAccessible(page, 'the profile page')
})

test('archived project and not-found pages', async ({ page }) => {
  const owner = await createUser('Owner')
  const project = await createProject(owner, `Closed ${Date.now().toString(36)}`)
  await createTask(owner, project, { title: 'Read-only task' })
  await archiveProject(owner, project)

  await signIn(page, owner, `/projects/${project.id}`)
  await expect(page.getByText('This project is archived')).toBeVisible()
  await expectAccessible(page, 'an archived project')

  await signIn(page, owner, '/tasks/00000000-0000-0000-0000-000000000000')
  await expect(page.getByRole('heading', { name: 'Task not found' })).toBeVisible()
  await expectAccessible(page, 'the task not found page')
})
