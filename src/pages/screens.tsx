import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { PagePlaceholder } from '../components/PagePlaceholder'

export function ProjectsPage() {
  return (
    <PagePlaceholder
      title="Projects"
      description="List, create, edit and archive projects, and show membership."
    />
  )
}

export function ProjectDetailPage() {
  return (
    <PagePlaceholder
      title="Project"
      description="Task list or Kanban board with filters, pagination and status controls."
    />
  )
}

export function TaskDetailPage() {
  return (
    <PagePlaceholder
      title="Task"
      description="Description, assignee, priority, due date and comments."
    />
  )
}

export function DashboardPage() {
  return (
    <PagePlaceholder
      title="Dashboard"
      description="Task counts by status, overdue tasks and tasks assigned to you."
    />
  )
}

export function ProfilePage() {
  const { signOut } = useAuth()
  return (
    <section className="placeholder">
      <h1>Profile</h1>
      <p>Current user information (GET /api/users/me) arrives in Phase 3.</p>
      <button type="button" onClick={signOut}>
        Log out
      </button>
    </section>
  )
}

export function NotFoundPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <h1>Page not found</h1>
        <Link to="/projects">Back to projects</Link>
      </section>
    </main>
  )
}
