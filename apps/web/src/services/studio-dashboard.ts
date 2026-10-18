import 'server-only';
import {
  NewsArticle,
  Program,
  GalleryAlbum,
  FacultyProfile,
  Vacancy,
  ContactInquiry,
  SupportTicket,
} from '@/models';
import { WebsiteRecord } from '@/models/website-record';
export async function studioDashboard(actor: { inquiryAccess?: boolean; supportAccess?: boolean }) {
  const groups = [
    { label: 'News', href: '/studio/news', model: NewsArticle },
    { label: 'Programs', href: '/studio/programs', model: Program },
    { label: 'Gallery albums', href: '/studio/gallery', model: GalleryAlbum },
    { label: 'Faculty', href: '/studio/directory/faculty', model: FacultyProfile },
    { label: 'Vacancies', href: '/studio/directory/vacancies', model: Vacancy },
  ];
  const items = [];
  for (const group of groups) {
    const [draft, review, published, archived] = await Promise.all(
      (['draft', 'review', 'published', 'archived'] as const).map((state) =>
        group.model.countDocuments({ state }),
      ),
    );
    items.push({ label: group.label, href: group.href, draft, review, published, archived });
  }
  for (const [kind, label, href] of [
    ['faqs', 'FAQs', '/studio/faqs'],
    ['notices', 'Announcements', '/studio/notices'],
    ['privacy', 'Privacy', '/studio/legal/privacy'],
    ['terms', 'Terms', '/studio/legal/terms'],
  ] as const) {
    const [draft, review, published, archived] = await Promise.all(
      (['draft', 'review', 'published', 'archived'] as const).map((state) =>
        WebsiteRecord.countDocuments({ kind, state }),
      ),
    );
    items.push({ label, href, draft, review, published, archived });
  }
  return {
    items,
    unreadInquiries: actor.inquiryAccess
      ? await ContactInquiry.countDocuments({ status: 'received' })
      : null,
    receivedTickets: actor.supportAccess
      ? await SupportTicket.countDocuments({ contractVersion: 2, status: 'received' })
      : null,
  };
}
