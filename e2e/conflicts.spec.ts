import { expect, test } from '@playwright/test'
import { createProject, createTask, createUser, getTask, updateTask } from './support/api.ts'
import { signIn } from './support/ui.ts'

test('saving over a change made elsewhere is refused, and Reload brings the change in', async ({ page }) => {
  const owner = await createUser('Owner')
  const project = await createProject(owner, `Busy ${Date.now().toString(36)}`)
  const task = await createTask(owner, project, { title: 'Original title' })
  await signIn(page, owner, `/tasks/${task.id}`)

  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit task' })
  await expect(dialog.getByLabel('Title')).toHaveValue('Original title')

  // Meanwhile, someone saves a change (here: the same owner in another tab, through the API).
  const current = await getTask(owner, task.id)
  await updateTask(owner, task.id, { title: 'Changed elsewhere', version: current.version })

  await dialog.getByLabel('Title').fill('My stale edit')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Changed by someone else')

  await dialog.getByRole('button', { name: 'Reload' }).click()
  await expect(dialog.getByLabel('Title')).toHaveValue('Changed elsewhere')
  await expect(page.getByRole('heading', { name: 'Changed elsewhere', level: 1 })).toBeVisible()

  await dialog.getByLabel('Title').fill('Agreed title')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Agreed title', level: 1 })).toBeVisible()
  expect((await getTask(owner, task.id)).version).toBe(current.version + 2)
})
