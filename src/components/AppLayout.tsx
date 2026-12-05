import { NavLink, Outlet } from 'react-router'

/** Shell for signed-in pages: header navigation + page content. */
export function AppLayout() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <span className="brand">Task Manager</span>
        <nav aria-label="Main">
          <NavLink to="/projects">Projects</NavLink>
          <NavLink to="/profile">Profile</NavLink>
        </nav>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
