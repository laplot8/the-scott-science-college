export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'RATE_LIMITED'
  | 'DATABASE_UNAVAILABLE'
  | 'CONFLICT'
  | 'POLICY_CHANGED'
  | 'VERIFICATION_FAILED'
  | 'VERIFICATION_REQUIRED'
  | 'UNSUPPORTED_UPLOAD'
  | 'NOT_FOUND'
  | 'INTERNAL_ERROR'
  | 'PAYLOAD_TOO_LARGE'
  | 'ADMISSIONS_CLOSED';
export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    public status: number,
    message: string,
    public fields?: Record<string, string[]>,
  ) {
    super(message);
  }
}
