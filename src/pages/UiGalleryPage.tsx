import { useState } from 'react'
import { useToast } from '../components/toast/useToast'
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorBanner,
  PageHeader,
  Pagination,
  Select,
  Spinner,
  TextArea,
  TextField,
} from '../components/ui'
import styles from './UiGalleryPage.module.css'

const STATUS_OPTIONS = [
  { value: 'TODO', label: 'To do' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'DONE', label: 'Done' },
]

/**
 * Development-only catalogue of the shared components (route /dev/ui, not in production builds).
 * Used to review the design system and to check keyboard and screen-reader behaviour in one place.
 */
export default function UiGalleryPage() {
  const toast = useToast()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [page, setPage] = useState(0)

  function confirmDelete() {
    setBusy(true)
    setTimeout(() => {
      setBusy(false)
      setConfirmOpen(false)
      toast.show('Task deleted')
    }, 800)
  }

  return (
    <main className={styles.page}>
      <PageHeader
        title="UI components"
        description="Shared building blocks for every screen (development only)."
        back={{ to: '/login', label: 'Back to sign in' }}
        actions={<Button onClick={() => setDialogOpen(true)}>Open dialog</Button>}
      />

      <div className={styles.grid}>
        <Card title="Buttons">
          <div className={styles.row}>
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="ghost">Ghost</Button>
          </div>
          <div className={styles.row}>
            <Button size="sm">Small</Button>
            <Button loading>Saving</Button>
            <Button disabled>Disabled</Button>
            <ButtonLink to="/projects">Link button</ButtonLink>
          </div>
        </Card>

        <Card title="Badges">
          <div className={styles.row}>
            <Badge>To do</Badge>
            <Badge tone="info">In progress</Badge>
            <Badge tone="success">Done</Badge>
            <Badge tone="warning">High</Badge>
            <Badge tone="danger">Overdue</Badge>
          </div>
        </Card>

        <Card title="Form fields">
          <TextField label="Title" required hint="Up to 200 characters." />
          <TextField label="Email" type="email" error="Email is already registered" defaultValue="alice@example.com" />
          <Select label="Status" options={STATUS_OPTIONS} placeholder="Any status" />
          <TextArea label="Description" />
        </Card>

        <Card title="Feedback">
          <ErrorBanner message="Could not load projects." onRetry={() => toast.show('Retrying…', 'info')} />
          <ErrorBanner
            tone="warning"
            title="Changed by someone else"
            message="Reload the task to see the latest version."
            retryLabel="Reload"
            onRetry={() => undefined}
          />
          <div className={styles.row}>
            <Spinner showLabel />
            <Button variant="secondary" onClick={() => toast.show('Project archived')}>
              Success toast
            </Button>
            <Button variant="secondary" onClick={() => toast.show('Could not save the task', 'danger')}>
              Error toast
            </Button>
          </div>
        </Card>

        <Card title="Empty state and paging">
          <EmptyState
            title="No tasks yet"
            message="Create the first task for this project."
            action={<Button size="sm">New task</Button>}
          />
          <Pagination page={page} totalPages={5} totalElements={45} itemLabel="tasks" onPageChange={setPage} />
        </Card>

        <Card title="Confirm dialog">
          <p>Destructive actions always ask first. Focus starts on Cancel.</p>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            Delete task
          </Button>
        </Card>
      </div>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="New project"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setDialogOpen(false)}>Create project</Button>
          </>
        }
      >
        <TextField label="Name" required />
        <TextArea label="Description" />
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete task?"
        message="“Write the README” and its comments will be deleted. This cannot be undone."
        confirmLabel="Delete task"
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </main>
  )
}
