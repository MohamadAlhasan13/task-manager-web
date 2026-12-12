import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { membersApi, projectsApi } from '../endpoints'
import { queryKeys } from '../queryKeys'
import type { CreateProjectRequest, ProjectResponse, UpdateProjectRequest } from '../types'

/**
 * Data hooks for projects and members. Each change refreshes exactly what it affects, so every
 * screen shows the same data without manual reloads.
 */

/** My projects; archived ones only when asked for (GET /api/projects?archived=false otherwise). */
export function useProjects(includeArchived: boolean) {
  const archived = includeArchived ? undefined : false
  return useQuery({ queryKey: queryKeys.projects.list(archived), queryFn: () => projectsApi.list(archived) })
}

export function useProject(projectId: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.projects.detail(projectId),
    queryFn: () => projectsApi.get(projectId),
    enabled: options.enabled ?? true,
  })
}

export function useMembers(projectId: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.projects.members(projectId),
    queryFn: () => membersApi.list(projectId),
    enabled: options.enabled ?? true,
  })
}

/** Counts by status, overdue tasks and my open tasks. Task changes refresh it (see hooks/tasks.ts). */
export function useDashboard(projectId: string) {
  return useQuery({ queryKey: queryKeys.projects.dashboard(projectId), queryFn: () => projectsApi.dashboard(projectId) })
}

/** After any project change: the detail gets the new response, every project list refetches. */
function useStoreProject() {
  const queryClient = useQueryClient()
  return (project: ProjectResponse) => {
    queryClient.setQueryData(queryKeys.projects.detail(project.id), project)
    void queryClient.invalidateQueries({ queryKey: ['projects', 'list'] })
  }
}

export function useCreateProject() {
  const store = useStoreProject()
  return useMutation({ mutationFn: (body: CreateProjectRequest) => projectsApi.create(body), onSuccess: store })
}

/** Send `version` from the loaded project: a newer change by someone else then fails with 409. */
export function useUpdateProject(projectId: string) {
  const store = useStoreProject()
  return useMutation({
    mutationFn: (body: UpdateProjectRequest) => projectsApi.update(projectId, body),
    onSuccess: store,
  })
}

export function useArchiveProject() {
  const store = useStoreProject()
  return useMutation({ mutationFn: (projectId: string) => projectsApi.archive(projectId), onSuccess: store })
}

export function useUnarchiveProject() {
  const store = useStoreProject()
  return useMutation({ mutationFn: (projectId: string) => projectsApi.unarchive(projectId), onSuccess: store })
}

/** Member changes affect the member list, member counts, and (on remove) task assignees. */
function useRefreshAfterMemberChange(projectId: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] }),
      queryClient.invalidateQueries({ queryKey: ['projects', 'list'] }),
      queryClient.invalidateQueries({ queryKey: ['tasks'] }),
    ])
}

export function useAddMember(projectId: string) {
  const refresh = useRefreshAfterMemberChange(projectId)
  return useMutation({ mutationFn: (email: string) => membersApi.add(projectId, { email }), onSuccess: refresh })
}

export function useRemoveMember(projectId: string) {
  const refresh = useRefreshAfterMemberChange(projectId)
  return useMutation({ mutationFn: (userId: string) => membersApi.remove(projectId, userId), onSuccess: refresh })
}
