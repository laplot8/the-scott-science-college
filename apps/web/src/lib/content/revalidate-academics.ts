import 'server-only';
import { revalidatePath } from 'next/cache';
export function revalidateAcademicPages() {
  for (const path of [
    '/',
    '/academics',
    '/admissions',
    '/admissions/apply',
    '/admissions/track',
    '/sitemap.xml',
  ])
    revalidatePath(path);
}
