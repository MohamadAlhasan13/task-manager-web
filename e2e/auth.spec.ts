import { expect, test } from '@playwright/test'
import { createUser, E2E_PASSWORD } from './support/api.ts'
import { notifications } from './support/ui.ts'

test('a new user registers, lands on an empty project list, and logs out', async ({ page }) => {
  const email = `e2e-register-${Date.now().toString(36)}@example.com`
  await page.goto('/register')
  await page.getByLabel('Name').fill('Rita Register')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(E2E_PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page).toHaveURL('/projects')
  await expect(page.getByText('No active projects')).toBeVisible()

  await page.getByRole('link', { name: 'Profile' }).click()
  await expect(page.getByRole('region', { name: 'Your account' })).toContainText(email)
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await expect(notifications(page)).toContainText('You have been logged out.')
})

test('registering an email that is taken shows the error on the Email field', async ({ page }) => {
  const existing = await createUser('Taken')
  await page.goto('/register')
  await page.getByLabel('Name').fill('Someone Else')
  await page.getByLabel('Email').fill(existing.email.toUpperCase())
  await page.getByLabel('Password').fill(E2E_PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page.getByText('Email is already registered')).toBeVisible()
  await expect(page).toHaveURL('/register')
})

test('a wrong password is refused and a protected page waits behind sign-in', async ({ page }) => {
  const user = await createUser('Login')
  await page.goto('/profile')
  await expect(page).toHaveURL('/login')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill('not-the-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toContainText('Invalid email or password')

  await page.getByLabel('Password').fill(E2E_PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/profile')
  await expect(page.getByRole('region', { name: 'Your account' })).toContainText(user.name)
})

test('the login page says it is connected to the API', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByText('API connected')).toBeVisible()
})
