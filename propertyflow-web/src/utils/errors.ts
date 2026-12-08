export class ApiError extends Error {
  readonly status: number | undefined;
  readonly fieldErrors: Record<string, string>;
  readonly details: string[];

  constructor(
    message: string,
    status?: number,
    fieldErrors: Record<string, string> = {},
    details: string[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.details = details;
  }
}

interface ErrorBody {
  message?: unknown;
  errors?: unknown;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function addFieldError(fields: Record<string, string>, field: string, message: string) {
  if (!fields[field]) fields[field] = message;
}

// Accepts the shapes a NestJS/class-validator backend may produce inside `errors`.
export function extractFieldErrors(errors: unknown): {
  fieldErrors: Record<string, string>;
  details: string[];
} {
  const fieldErrors: Record<string, string> = {};
  const details: string[] = [];
  const list = Array.isArray(errors) ? errors : errors ? [errors] : [];

  for (const item of list) {
    if (typeof item === 'string') {
      details.push(item);
      const m = /^([a-z][A-Za-z0-9_.]*)\s+(.+)$/.exec(item);
      if (m?.[1] && m[2] && /[A-Z]/.test(m[1])) addFieldError(fieldErrors, m[1], item);
      else if (m?.[1] && m[2] && ['email', 'password', 'month', 'year', 'type', 'file'].includes(m[1]))
        addFieldError(fieldErrors, m[1], item);
    } else if (isRecord(item)) {
      const field = item.field ?? item.property ?? item.path;
      let message: string | undefined;
      if (typeof item.message === 'string') message = item.message;
      else if (Array.isArray(item.message)) message = item.message.map(String).join(', ');
      else if (isRecord(item.constraints)) message = Object.values(item.constraints).map(String).join(', ');
      if (message) details.push(typeof field === 'string' ? `${field}: ${message}` : message);
      if (typeof field === 'string' && message) addFieldError(fieldErrors, field, message);
    }
  }
  return { fieldErrors, details };
}

export function defaultMessageForStatus(status?: number): string {
  switch (status) {
    case 400:
      return 'The request was invalid. Please check the form and try again.';
    case 401:
      return 'Your session has expired or the credentials are invalid.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested record was not found.';
    case 409:
      return 'This change conflicts with existing data.';
    case 413:
      return 'The uploaded file is too large.';
    case 422:
      return 'Some fields are invalid.';
    default:
      return status && status >= 500
        ? 'The server encountered an error. Please try again later.'
        : 'Something went wrong. Please try again.';
  }
}

export function buildApiError(status: number | undefined, body: unknown): ApiError {
  const b: ErrorBody = isRecord(body) ? body : {};
  const { fieldErrors, details } = extractFieldErrors(b.errors);
  let message: string | undefined;
  if (typeof b.message === 'string' && b.message.trim() !== '') message = b.message;
  else if (Array.isArray(b.message)) {
    const parsed = extractFieldErrors(b.message);
    Object.assign(fieldErrors, parsed.fieldErrors);
    message = b.message.map(String).join('. ');
  }
  return new ApiError(message ?? defaultMessageForStatus(status), status, fieldErrors, details);
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof Error) return new ApiError(error.message);
  return new ApiError('Something went wrong. Please try again.');
}

export function errorMessage(error: unknown): string {
  return toApiError(error).message;
}