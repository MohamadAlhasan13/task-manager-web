import { Link } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { AuthLayout } from '../components/AuthLayout'
import { Button, Card, EmptyState, PageHeader } from '../components/ui'

/** Stand-in for a screen that a later Phase 3 branch builds. */
function ScreenPlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState title="Coming soon" message="This screen is built in a later Phase 3 step." />
    </>
  )
}

export function ProjectsPage() {
  return (
    <ScreenPlaceholder
      title="Projects"
      description="List, create, edit and archive projects, and show membership."
    />
  )
}

export function ProjectDetailPage() {
  return (
    <ScreenPlaceholder
      title="Project"
      description="Task list or Kanban board with filters, pagination and status controls."
    />
  )
}

export function TaskDetailPage() {
  return (
    <ScreenPlaceholder title="Task" description="Description, assignee, priority, due date and comments." />
  )
}

export function DashboardPage() {
  return (
    <ScreenPlaceholder
      title="Dashboard"
      description="Task counts by status, overdue tasks and tasks assigned to you."
    />
  )
}

export function ProfilePage() {
  const { signOut } = useAuth()
  return (
    <>
      <PageHeader title="Profile" />
      <Card title="Your account">
        <p className="muted">Current user information (GET /api/users/me) arrives in the auth screens step.</p>
        <Button variant="secondary" onClick={() => signOut()}>
          Log out
        </Button>
      </Card>
    </>
  )
}

export function NotFoundPage() {
  return (
    <AuthLayout title="Page not found">
      <p>The page you asked for does not exist.</p>
      <Link to="/projects">Back to projects</Link>
    </AuthLayout>
  )
}
