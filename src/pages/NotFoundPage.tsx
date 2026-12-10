import { Link } from 'react-router'
import { AuthLayout } from '../components/AuthLayout'

/** Any address the app doesn't know. */
export function NotFoundPage() {
  return (
    <AuthLayout title="Page not found">
      <p>The page you asked for does not exist.</p>
      <Link to="/projects">Back to projects</Link>
    </AuthLayout>
  )
}
