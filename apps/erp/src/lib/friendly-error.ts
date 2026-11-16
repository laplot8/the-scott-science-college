/**
 * Human-Friendly Error Formatter for Scott Science College ERP Portal
 * Translates technical database exceptions, Zod schema issues, and HTTP status codes
 * into polite, instructional English messages for non-technical users.
 */

export interface FriendlyErrorResult {
  message: string;
  fieldErrors?: Record<string, string>;
}

export function formatFriendlyError(error: unknown): FriendlyErrorResult {
  if (!error) {
    return { message: 'An unexpected issue occurred. Please try again.' };
  }

  // Handle standard Error instance
  if (error instanceof Error) {
    const msg = error.message;

    if (
      msg.includes('Failed to fetch') ||
      msg.includes('NetworkError') ||
      msg.includes('ECONNREFUSED')
    ) {
      return {
        message:
          'Unable to connect to the ERP server. Please verify your connection or contact IT support.',
      };
    }

    if (msg.includes('E11000') || msg.includes('duplicate key')) {
      if (msg.includes('code')) {
        return {
          message: 'A student, staff, or course with this ID code already exists in the registry.',
        };
      }
      if (msg.includes('email')) {
        return { message: 'This email address is already associated with an existing account.' };
      }
      return {
        message: 'A duplicate record was detected. Please ensure all identifiers are unique.',
      };
    }

    if (msg.includes('INVALID_CREDENTIALS') || msg.includes('Invalid credentials')) {
      return { message: 'Incorrect username, roll number, or password. Please try again.' };
    }

    if (msg.includes('MFA_REQUIRED')) {
      return {
        message: 'Two-factor authentication is required. Please provide your 6-digit code.',
      };
    }

    if (msg.includes('MFA_INVALID')) {
      return { message: 'Invalid authentication code. Please check your authenticator app.' };
    }

    if (msg.includes('RATE_LIMIT_EXCEEDED') || msg.includes('Too many requests')) {
      return {
        message: 'Too many attempts. For security reasons, please wait a minute before retrying.',
      };
    }

    if (msg.includes('Cast to ObjectId failed') || msg.includes('invalid id')) {
      return { message: 'The specified record could not be found.' };
    }

    if (
      msg.includes('Authentication required') ||
      msg.includes('Unauthorized') ||
      msg.includes('401')
    ) {
      return { message: 'Your session has expired. Please sign in again.' };
    }

    if (msg.includes('Forbidden') || msg.includes('403')) {
      return { message: 'You do not have administrative authorization for this action.' };
    }

    return { message: msg };
  }

  // Handle JSON object response from API
  if (typeof error === 'object' && error !== null) {
    const errObj = error as Record<string, unknown>;

    // Zod issues array
    if (Array.isArray(errObj.issues)) {
      const fieldErrors: Record<string, string> = {};
      const friendlySummaries: string[] = [];

      for (const issue of errObj.issues) {
        const path = Array.isArray(issue.path) ? issue.path.join('.') : 'field';
        const rawMsg = String(issue.message || 'Invalid input');
        let friendly = rawMsg;

        if (issue.code === 'invalid_type' && issue.received === 'undefined') {
          friendly = `This field is required.`;
        } else if (rawMsg.includes('Required')) {
          friendly = `Please fill out this required field.`;
        } else if (rawMsg.includes('regex') && path.includes('date')) {
          friendly = `Please enter a valid calendar date (YYYY-MM-DD).`;
        } else if (rawMsg.includes('regex') && path.includes('code')) {
          friendly = `Identifier must follow college format (e.g., STU-2026-0001).`;
        }

        fieldErrors[path] = friendly;
        friendlySummaries.push(friendly);
      }

      return {
        message: friendlySummaries[0] || 'Please review and correct the errors in the form.',
        fieldErrors,
      };
    }

    if (typeof errObj.message === 'string') {
      return formatFriendlyError(new Error(errObj.message));
    }

    if (typeof errObj.error === 'string') {
      return formatFriendlyError(new Error(errObj.error));
    }
  }

  if (typeof error === 'string') {
    return formatFriendlyError(new Error(error));
  }

  return { message: 'An unexpected issue occurred. Please verify your inputs and try again.' };
}
