export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export class ClientApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

export async function apiFetch<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<{ data: T; meta?: Record<string, unknown> }> {
  const res = await fetch(input, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const json = await res.json().catch(() => null);

  if (!res.ok) {
    const errPayload: ApiErrorPayload = json?.error ?? {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Request failed',
    };
    throw new ClientApiError(res.status, errPayload);
  }

  return json as { data: T; meta?: Record<string, unknown> };
}

const KNOWN_ERROR_CODES = new Set([
  'UNAUTHORIZED',
  'INVALID_CREDENTIALS',
  'ACCOUNT_LOCKED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'CONSTRAINT_VIOLATION',
  'INVALID_ID',
  'ROLE_IN_USE',
  'PROTECTED_ROLE',
  'CANNOT_LOCK_SELF',
  'CANNOT_DELETE_SELF',
  'LAST_ADMIN_REQUIRED',
  'STUDENT_CODE_REQUIRED',
  'CURRENT_PASSWORD_INCORRECT',
  'VALIDATION_ERROR',
  'INTERNAL_SERVER_ERROR',
  'REGISTRATION_CLOSED',
  'EVENT_FULL',
  'ALREADY_REGISTERED',
  'CANNOT_CANCEL',
  'EVENT_NOT_STARTED',
  'EVENT_HAS_REGISTRATIONS',
  'POINT_WEIGHT_MISSING',
  'CAPACITY_BELOW_REGISTRATIONS',
  'INVALID_TIME_RANGE',
  'INVALID_BACKUP',
  'BACKUP_CHECKSUM_MISMATCH',
  'RESTORE_FAILED',
]);

export function resolveErrorKey(err: unknown): string {
  if (err instanceof ClientApiError && KNOWN_ERROR_CODES.has(err.code)) {
    return `errors.${err.code}`;
  }
  return 'errors.INTERNAL_SERVER_ERROR';
}
