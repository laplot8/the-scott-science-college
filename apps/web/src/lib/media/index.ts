import { AppError } from '../errors';
// Upload processing and consent review belong to the later media phase. Reject every upload now.
export function rejectUpload(): never {
  throw new AppError('UNSUPPORTED_UPLOAD', 415, 'File uploads are not enabled.');
}
