/**
 * Where to go after signing in: the page the user asked for (ProtectedRoute puts it in the
 * router state as `from`), or the projects list. Only paths inside this app are accepted,
 * never "//other-site" or a full URL, so a crafted link can't send the user elsewhere.
 */
export function redirectTarget(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/login')
    ? from
    : '/projects'
}
