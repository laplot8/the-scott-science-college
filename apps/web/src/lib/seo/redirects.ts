// Exact verified legacy page equivalents only; unknown paths retain their 404.
export const historicRedirects = [
  ['/index', '/'],
  ['/index/index', '/'],
  ['/index/aboutus', '/about'],
  ['/index/courses', '/academics'],
  ['/index/faculties', '/faculty'],
  ['/index/gallery', '/gallery'],
  ['/index/contactus', '/contact'],
  ['/index/admission', '/admissions'],
  ['/index/career', '/careers'],
] as const;
