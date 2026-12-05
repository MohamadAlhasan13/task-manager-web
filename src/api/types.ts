/** Error body returned by every API endpoint (matches the backend's ApiError record). */
export interface ApiErrorBody {
  timestamp: string
  status: number
  error: string
  message: string
  path: string
  /** Only sent for 400 validation errors (field name -> message). */
  fieldErrors?: Record<string, string>
}

export interface HealthResponse {
  status: string
  timestamp: string
}
