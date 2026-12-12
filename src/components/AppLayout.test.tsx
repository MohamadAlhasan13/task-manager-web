import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test/renderWithProviders'
import { AppLayout } from './AppLayout'

function Harness() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/projects" element={<h1>Projects page</h1>} />
        <Route path="/profile" element={<h1>Profile page</h1>} />
      </Route>
    </Routes>
  )
}

describe('AppLayout', () => {
  it('has a skip link to the main content', () => {
    renderWithProviders(<Harness />, '/projects')

    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main-content')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
  })

  it('marks the current page in the main navigation', async () => {
    renderWithProviders(<Harness />, '/projects')
    const nav = screen.getByRole('navigation', { name: 'Main' })

    expect(screen.getByRole('link', { name: 'Projects' })).toHaveAttribute('aria-current', 'page')
    await userEvent.click(screen.getByRole('link', { name: 'Profile' }))

    expect(screen.getByRole('heading', { name: 'Profile page' })).toBeInTheDocument()
    expect(nav.querySelector('[aria-current="page"]')).toHaveTextContent('Profile')
  })

  it('has a menu button that opens and closes the navigation on small screens', async () => {
    renderWithProviders(<Harness />, '/projects')
    const menu = screen.getByRole('button', { name: 'Menu' })
    const nav = screen.getByRole('navigation', { name: 'Main' })

    expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(menu).toHaveAttribute('aria-controls', nav.id)

    await userEvent.click(menu)
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true')

    // Choosing a page closes the menu again.
    await userEvent.click(screen.getByRole('link', { name: 'Profile' }))
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false')
  })
})
