interface PagePlaceholderProps {
  title: string
  /** What this screen will contain, from spec section 10. */
  description: string
}

/** Phase 1 stand-in for a screen that is built in Phase 3. */
export function PagePlaceholder({ title, description }: PagePlaceholderProps) {
  return (
    <section className="placeholder">
      <h1>{title}</h1>
      <p>{description}</p>
      <p className="muted">Coming in Phase 3.</p>
    </section>
  )
}
