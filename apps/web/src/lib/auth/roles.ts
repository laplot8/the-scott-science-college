export function websiteRole(role: string) {
  return role === 'Admin' || role === 'WebsiteAdmin' ? 'WebsiteAdmin' : 'WebsiteEditor';
}
export function legacyRole(role: string) {
  return websiteRole(role) === 'WebsiteAdmin' ? ('Admin' as const) : ('Editor' as const);
}
export function isPrivilegedRole(role: string) {
  return websiteRole(role) === 'WebsiteAdmin';
}
