import { expect, type Page } from '@playwright/test'
import { E2E_PASSWORD, type User } from './api.ts'

/**
 * Opens `path` and signs in on the login page it redirects to. The token lives in memory only, so
 * every page.goto() starts signed out; move around by clicking after this.
 */
export async function signIn(page: Page, user: User, path = '/projects'): Promise<void> {
  await page.goto(path)
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill(E2E_PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(path)
}

/** The toast list; each test checks the message its action should show. */
export function notifications(page: Page) {
  return page.getByRole('list', { name: 'Notifications' })
}
