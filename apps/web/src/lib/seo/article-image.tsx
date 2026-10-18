import { ImageResponse } from 'next/og';
import type { getNewsArticle } from '@/repositories/news';
import { newsDate } from '@/lib/content/news';
const size = { width: 1200, height: 630 };
export function renderArticleImage(item: NonNullable<Awaited<ReturnType<typeof getNewsArticle>>>) {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#faf8f3',
        color: '#15364a',
        padding: '64px 72px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderTop: '12px solid #176b9d',
      }}
    >
      <div style={{ display: 'flex', fontSize: 24 }}>THE SCOTT SCIENCE COLLEGE</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ fontSize: 20, color: '#176b9d' }}>{item.category}</div>
        <div
          style={{ fontSize: item.title.length > 100 ? 44 : 56, lineHeight: 1.2, display: 'flex' }}
        >
          {item.title}
        </div>
      </div>
      <div
        style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20, color: '#50616b' }}
      >
        <span>{newsDate(item.date)}</span>
        <span>News & announcements</span>
      </div>
    </div>,
    size,
  );
}
