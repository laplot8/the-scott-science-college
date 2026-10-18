import { ImageResponse } from 'next/og';
import { programCategories } from '@/lib/content/programs';
import type { PublicProgram } from '@/repositories/programs';
export function renderProgramImage(item: PublicProgram) {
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ fontSize: 22, color: '#176b9d' }}>{programCategories[item.category]}</div>
        <div
          style={{ fontSize: item.title.length > 100 ? 44 : 60, lineHeight: 1.2, display: 'flex' }}
        >
          {item.title}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22 }}>
        <span>Academics &amp; programs</span>
        <span>Explore your next chapter</span>
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
