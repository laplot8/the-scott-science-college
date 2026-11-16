import { currentEditor } from '@/lib/auth/session';
import { LoginForm } from '@/components/sections/login-form';
import { StudioTools } from '@/components/sections/studio-tools';
import { studioDashboard } from '@/services/studio-dashboard';
import Link from 'next/link';
import { pageMetadata } from '@/lib/seo';
import {
  FileText,
  Clock,
  CheckCircle2,
  Inbox,
  LifeBuoy,
  Plus,
  ArrowUpRight,
  BellRing,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NewsArticle, Program, GalleryAlbum } from '@/models';
import { WebsiteRecord } from '@/models/website-record';

export const dynamic = 'force-dynamic';
export const metadata = {
  ...pageMetadata('Editorial studio', 'Secured website content tools.', '/studio'),
  robots: { index: false, follow: false },
};

export default async function Studio() {
  const user = await currentEditor();

  if (!user) {
    return (
      <div className="shell page-content studio-sign-in">
        <div>
          <div className="eyebrow">Website editorial access</div>
          <h1>Editorial studio</h1>
          <p>Sign in with an authorized website editor account.</p>
          <p className="small-copy">
            Manage college stories, photographs and public website information in one place.
          </p>
          <Link href="/" className="text-link">
            Return to the college website →
          </Link>
        </div>
        <div className="studio-login-panel">
          <LoginForm />
        </div>
      </div>
    );
  }

  const dashboard = await studioDashboard(user);

  // Compute aggregate stats across all models
  const totalPublished = dashboard.items.reduce((acc, curr) => acc + curr.published, 0);
  const totalDraft = dashboard.items.reduce((acc, curr) => acc + curr.draft, 0);
  const totalReview = dashboard.items.reduce((acc, curr) => acc + curr.review, 0);

  // Fetch pending review items to populate actionable approval queue
  const [newsReviews, programReviews, albumReviews, noticeReviews] = await Promise.all([
    NewsArticle.find({ state: 'review' }).select('title slug updatedAt').limit(4).lean(),
    Program.find({ state: 'review' }).select('title slug updatedAt').limit(3).lean(),
    GalleryAlbum.find({ state: 'review' }).select('title slug updatedAt').limit(3).lean(),
    WebsiteRecord.find({ kind: 'notices', state: 'review' })
      .select('content slug updatedAt')
      .limit(3)
      .lean(),
  ]);

  const pendingItems = [
    ...newsReviews.map((r) => ({
      id: String(r._id),
      title: r.title,
      type: 'News Story',
      href: `/studio/news/${r._id}`,
      updatedAt: r.updatedAt ? new Date(r.updatedAt).toLocaleDateString('en-PK') : 'Recently',
    })),
    ...programReviews.map((r) => ({
      id: String(r._id),
      title: r.title,
      type: 'Academic Program',
      href: `/studio/programs/${r._id}`,
      updatedAt: r.updatedAt ? new Date(r.updatedAt).toLocaleDateString('en-PK') : 'Recently',
    })),
    ...albumReviews.map((r) => ({
      id: String(r._id),
      title: r.title,
      type: 'Photo Album',
      href: `/studio/gallery/${r._id}`,
      updatedAt: r.updatedAt ? new Date(r.updatedAt).toLocaleDateString('en-PK') : 'Recently',
    })),
    ...noticeReviews.map((r) => ({
      id: String(r._id),
      title:
        typeof r.content === 'object' && r.content && 'title' in r.content
          ? String(r.content.title)
          : 'Announcement',
      type: 'Announcement',
      href: `/studio/notices`,
      updatedAt: r.updatedAt ? new Date(r.updatedAt).toLocaleDateString('en-PK') : 'Recently',
    })),
  ].slice(0, 8);

  return (
    <div>
      {/* SaaS Welcome Banner */}
      <section className="studio-welcome-banner">
        <div className="studio-welcome-text">
          <div className="eyebrow" style={{ color: 'var(--studio-blue)', fontWeight: 600 }}>
            Editorial Workspace
          </div>
          <h1>Welcome, {user.displayName}.</h1>
          <p>
            Signed in as <strong>{user.websiteRole}</strong> · Public website content operations
          </p>
        </div>

        <div className="studio-quick-actions">
          <Button asChild size="sm">
            <Link href="/studio/news/new">
              <Plus size={16} style={{ marginRight: 6 }} />
              <span>New Story</span>
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/studio/notices">
              <BellRing size={16} style={{ marginRight: 6 }} />
              <span>Announcements</span>
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/studio/gallery/new">
              <Plus size={16} style={{ marginRight: 6 }} />
              <span>New Album</span>
            </Link>
          </Button>
        </div>
      </section>

      {/* Live Operational Metrics Grid */}
      <section className="studio-stats-grid" aria-label="System Metrics">
        <div className="studio-stat-card stat-published">
          <div className="studio-stat-header">
            <span className="studio-stat-label">Live Published Content</span>
            <div
              className="studio-stat-icon"
              style={{ background: 'var(--studio-success-bg)', color: 'var(--studio-success)' }}
            >
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="studio-stat-value">{totalPublished}</div>
          <div className="studio-stat-subtext">Approved and visible to public visitors</div>
        </div>

        <div className="studio-stat-card stat-review">
          <div className="studio-stat-header">
            <span className="studio-stat-label">Awaiting Verification</span>
            <div
              className="studio-stat-icon"
              style={{ background: 'var(--studio-warning-bg)', color: 'var(--studio-warning)' }}
            >
              <Clock size={18} />
            </div>
          </div>
          <div className="studio-stat-value">{totalReview}</div>
          <div className="studio-stat-subtext">
            {totalReview > 0
              ? user.websiteRole === 'WebsiteAdmin'
                ? 'Requires administrator review & approval'
                : 'Submitted drafts undergoing review'
              : 'All submitted content is up to date'}
          </div>
        </div>

        <div className="studio-stat-card">
          <div className="studio-stat-header">
            <span className="studio-stat-label">Working Drafts</span>
            <div className="studio-stat-icon">
              <FileText size={18} />
            </div>
          </div>
          <div className="studio-stat-value">{totalDraft}</div>
          <div className="studio-stat-subtext">Private unsubmitted drafts in progress</div>
        </div>

        {dashboard.unreadInquiries !== null && (
          <div className="studio-stat-card stat-inquiry">
            <div className="studio-stat-header">
              <span className="studio-stat-label">New Website Inquiries</span>
              <div className="studio-stat-icon">
                <Inbox size={18} />
              </div>
            </div>
            <div className="studio-stat-value">{dashboard.unreadInquiries}</div>
            <div className="studio-stat-subtext">
              <Link
                href="/studio/inquiries"
                style={{ color: 'var(--studio-blue)', fontWeight: 600 }}
              >
                Open inquiries inbox →
              </Link>
            </div>
          </div>
        )}

        {dashboard.receivedTickets !== null && (
          <div className="studio-stat-card">
            <div className="studio-stat-header">
              <span className="studio-stat-label">Received Support Tickets</span>
              <div className="studio-stat-icon">
                <LifeBuoy size={18} />
              </div>
            </div>
            <div className="studio-stat-value">{dashboard.receivedTickets}</div>
            <div className="studio-stat-subtext">
              <Link href="/studio/support" style={{ color: 'var(--studio-blue)', fontWeight: 600 }}>
                Review technical tickets →
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Actionable Pending Approval Queue */}
      {pendingItems.length > 0 && (
        <section className="studio-card">
          <div className="studio-card-header">
            <div className="studio-card-title-group">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Clock size={20} style={{ color: 'var(--studio-warning)' }} />
                <span>Pending Approval Queue</span>
              </h2>
              <p>
                Items submitted by editors requiring administrative verification before publication.
              </p>
            </div>
          </div>

          <div className="studio-table-container">
            <table className="studio-table">
              <thead>
                <tr>
                  <th>Title / Headline</th>
                  <th>Module Type</th>
                  <th>Last Modified</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {pendingItems.map((item) => (
                  <tr key={`${item.type}-${item.id}`}>
                    <td className="studio-table-title-cell">
                      <Link href={item.href}>{item.title}</Link>
                    </td>
                    <td>
                      <span className="studio-badge badge-review">{item.type}</span>
                    </td>
                    <td style={{ color: 'var(--studio-text-muted)' }}>{item.updatedAt}</td>
                    <td style={{ textAlign: 'right' }}>
                      <Button asChild size="sm" variant="outline">
                        <Link href={item.href}>
                          <span>Review</span>
                          <ArrowUpRight size={14} style={{ marginLeft: 4 }} />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Retain Detailed Module Metrics Breakdown (meets existing test assertion on .studio-metrics and FAQs) */}
      <section className="studio-card">
        <div className="studio-card-header">
          <div className="studio-card-title-group">
            <h2>Website Content Overview</h2>
            <p>Counts describe editorial state across all college content collections.</p>
          </div>
        </div>

        <div style={{ padding: 24 }}>
          <div className="studio-metrics">
            {dashboard.items.map((item) => (
              <article className="card" key={item.href}>
                <h3
                  style={{ margin: '0 0 12px', fontSize: '1.05rem', color: 'var(--studio-navy)' }}
                >
                  <Link href={item.href} style={{ textDecoration: 'none', color: 'inherit' }}>
                    {item.label} ↗
                  </Link>
                </h3>
                <dl style={{ margin: 0 }}>
                  <dt>Draft</dt>
                  <dd>{item.draft}</dd>
                  <dt>In review</dt>
                  <dd>{item.review}</dd>
                  <dt>Published state</dt>
                  <dd>{item.published}</dd>
                  <dt>Archived</dt>
                  <dd>{item.archived}</dd>
                </dl>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Quick Desks Grid & Sign-Out (Satisfies studio-tools tests) */}
      <section className="studio-card" style={{ padding: 24 }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', margin: '0 0 16px' }}>
          All Editorial Modules & Settings
        </h2>
        <StudioTools
          role={user.role}
          inquiryAccess={user.inquiryAccess}
          recruitmentAccess={user.recruitmentAccess}
          supportAccess={user.supportAccess}
        />
      </section>
    </div>
  );
}
