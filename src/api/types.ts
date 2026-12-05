/** Error body returned by every API endpoint (matches the backend's ApiError record). */
export interface ApiErrorBody {
  timestamp: string
  status: number
  error: string
  message: string
  path: string
  fieldErrors: Record<string, string> | null
}

export interface HealthResponse {
  status: 'UP' | string
  timestamp: string
}
