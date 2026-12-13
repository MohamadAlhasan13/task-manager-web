import { expect, test } from '@playwright/test'
import { addMember, createProject, createTask, createUser } from './support/api.ts'
import { signIn } from './support/ui.ts'

test('a member reads everything but changes only what the rules allow', async ({ page }) => {
  const owner = await createUser('Owner')
  const member = await createUser('Member')
  const project = await createProject(owner, `Shared ${Date.now().toString(36)}`)
  await addMember(owner, project, member)
  await createTask(owner, project, { title: 'Mine to do', assigneeId: member.id })
  await createTask(owner, project, { title: 'Someone else to do', assigneeId: owner.id })
  await signIn(page, member)

  await expect(page.getByRole('link', { name: `Open ${project.name}` })).toBeVisible()
  await expect(page.getByRole('button', { name: `Archive ${project.name}` })).toHaveCount(0)
  await page.getByRole('link', { name: `Open ${project.name}` }).click()

  // No owner controls.
  await expect(page.getByRole('heading', { name: project.name })).toBeVisible()
  await expect(page.getByRole('button', { name: 'New task' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0)

  // Status only on their own task.
  await expect(page.getByLabel('Status of Someone else to do')).toHaveCount(0)
  await page.getByLabel('Status of Mine to do').selectOption('DONE')
  await expect(page.getByLabel('Status of Mine to do')).toHaveValue('DONE')

  // On the task page: no Edit or Delete, but they can comment.
  await page.getByRole('link', { name: 'Mine to do' }).click()
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0)
  await page.getByLabel('Add a comment').fill('Finished it.')
  await page.getByRole('button', { name: 'Comment' }).click()
  await expect(page.getByRole('heading', { name: 'Comments (1)' })).toBeVisible()

  // The member list is readable, but only the owner can change it.
  await page.getByRole('link', { name: `← ${project.name}` }).click()
  await page.getByRole('button', { name: 'Members' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('list', { name: 'Members' })).toContainText(owner.name)
  await expect(dialog.getByRole('button', { name: /^Remove/ })).toHaveCount(0)
  await expect(dialog.getByLabel('Email of an existing user')).toHaveCount(0)
})

test('an outsider cannot open a project or task, and learns nothing about it', async ({ page }) => {
  const owner = await createUser('Owner')
  const outsider = await createUser('Outsider')
  const project = await createProject(owner, `Private ${Date.now().toString(36)}`)
  const task = await createTask(owner, project, { title: 'Secret plan' })

  await signIn(page, outsider, `/tasks/${task.id}`)
  await expect(page.getByRole('heading', { name: 'Task not found' })).toBeVisible()
  await expect(page.getByText('Secret plan')).toHaveCount(0)

  await signIn(page, outsider, `/projects/${project.id}`)
  await expect(page.getByRole('heading', { name: 'Project not found' })).toBeVisible()
  await expect(page.getByText(project.name)).toHaveCount(0)

  await signIn(page, outsider, `/projects/${project.id}/dashboard`)
  await expect(page.getByRole('heading', { name: 'Project not found' })).toBeVisible()
})
