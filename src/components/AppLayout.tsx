import { useId, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import styles from './AppLayout.module.css'
import { Button } from './ui'

const NAV_ITEMS = [
  { to: '/projects', label: 'Projects' },
  { to: '/profile', label: 'Profile' },
] as const

/**
 * Shell for signed-in pages: skip link, sticky header and the page content.
 * Below 600px the navigation folds behind a Menu button.
 */
export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const navId = useId()
  const closeMenu = () => setMenuOpen(false)

  return (
    <>
      <a className={styles.skipLink} href="#main-content">
        Skip to content
      </a>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link className={styles.brand} to="/projects" onClick={closeMenu}>
            Task Manager
          </Link>
          <Button
            className={styles.menuButton}
            variant="secondary"
            size="sm"
            aria-expanded={menuOpen}
            aria-controls={navId}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? 'Close menu' : 'Menu'}
          </Button>
          <nav id={navId} className={[styles.nav, menuOpen && styles.navOpen].filter(Boolean).join(' ')} aria-label="Main">
            <ul className={styles.links}>
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={closeMenu}
                    className={({ isActive }) => [styles.link, isActive && styles.active].filter(Boolean).join(' ')}
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main id="main-content" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
    </>
  )
}
