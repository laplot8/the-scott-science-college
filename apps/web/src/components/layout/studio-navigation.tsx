'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function StudioNavigation({
  admin,
  inquiry,
  recruitment,
  support,
}: {
  admin: boolean;
  inquiry: boolean;
  recruitment: boolean;
  support: boolean;
}) {
  const path = usePathname();
  const links = [
    ['Overview', '/studio'],
    ['News', '/studio/news'],
    ['Gallery', '/studio/gallery'],
    ['Programs', '/studio/programs'],
    ['People', '/studio/directory/faculty'],
    ['Vacancies', '/studio/directory/vacancies'],
    ['FAQs', '/studio/faqs'],
    ['Settings', '/studio/settings'],
    ['Account', '/studio/account'],
    ...(admin ? [['Activity', '/studio/activity']] : []),
    ...(inquiry ? [['Inquiries', '/studio/inquiries']] : []),
    ...(recruitment ? [['Recruitment', '/studio/recruitment']] : []),
    ...(support ? [['Support', '/studio/support']] : []),
  ];
  return (
    <nav className="shell studio-navigation" aria-label="Editorial tools">
      {links.map(([label, href]) => (
        <Link
          key={href}
          href={href!}
          aria-current={
            path === href || (href !== '/studio' && path.startsWith(`${href}/`))
              ? 'page'
              : undefined
          }
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
