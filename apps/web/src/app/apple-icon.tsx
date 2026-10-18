import { ImageResponse } from 'next/og';
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';
export const alt = 'Website shortcut — abstract scientific paths, not an official college logo';
export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        background: '#15364a',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          display: 'flex',
          width: 100,
          height: 100,
          border: '5px solid #faf8f3',
          borderRadius: 50,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{ width: 22, height: 22, background: '#faf8f3', borderRadius: 11 }} />
      </div>
    </div>,
    size,
  );
}
