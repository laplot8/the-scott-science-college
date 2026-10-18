import { endpoint } from '@/lib/http';
import { rejectUpload } from '@/lib/media';
export const POST = endpoint(async () => rejectUpload());
