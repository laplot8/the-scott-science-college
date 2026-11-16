/**
 * Human-Friendly Error Formatter for Scott Science College Editorial Studio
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
          'Unable to connect to the server. Please check your internet connection or server status.',
      };
    }

    if (msg.includes('E11000') || msg.includes('duplicate key')) {
      if (msg.includes('slug')) {
        return {
          message:
            'A page or article with this URL title already exists. Please choose a different title.',
        };
      }
      if (msg.includes('email')) {
        return { message: 'This email address is already registered in the system.' };
      }
      return {
        message: 'This record already exists. Please modify the unique title or identifier.',
      };
    }

    if (msg.includes('Cast to ObjectId failed') || msg.includes('invalid id')) {
      return { message: 'The requested record could not be found or has an invalid reference.' };
    }

    if (
      msg.includes('Authentication required') ||
      msg.includes('Unauthorized') ||
      msg.includes('401')
    ) {
      return { message: 'Your session has expired. Please log in again to continue.' };
    }

    if (msg.includes('Forbidden') || msg.includes('403')) {
      return { message: 'You do not have permission to perform this editorial action.' };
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
        } else if (rawMsg.includes('regex')) {
          friendly = `Please enter a valid format (e.g. YYYY-MM-DD for dates).`;
        }

        fieldErrors[path] = friendly;
        friendlySummaries.push(friendly);
      }

      return {
        message: friendlySummaries[0] || 'Please correct the highlighted errors in the form.',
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

  return { message: 'An unexpected issue occurred. Please verify your form and try again.' };
}
