import { ImageResponse } from 'next/og';
export const alt = 'The Scott Science College — your next chapter';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export default function Image() {
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        background: '#faf8f3',
        color: '#15364a',
        padding: 80,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div style={{ display: 'flex', fontSize: 28 }}>The Scott Science College</div>
      <div style={{ display: 'flex', flexDirection: 'column', fontSize: 86, letterSpacing: -4 }}>
        <span>Your next chapter.</span>
        <span style={{ color: '#176b9d' }}>Start with Scott.</span>
      </div>
      <div style={{ display: 'flex', fontSize: 24, color: '#50616b' }}>
        Explore. Ask questions. Take your next step.
      </div>
    </div>,
    size,
  );
}
