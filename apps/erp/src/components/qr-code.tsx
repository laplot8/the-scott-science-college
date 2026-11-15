import React, { useMemo } from 'react';
import { QrCode, QrCodeEcc } from '../lib/qrcodegen';

const ECC_MAP: Record<string, QrCodeEcc> = {
  L: QrCodeEcc.LOW,
  M: QrCodeEcc.MEDIUM,
  Q: QrCodeEcc.QUARTILE,
  H: QrCodeEcc.HIGH,
};

export interface QRCodeProps extends React.SVGProps<SVGSVGElement> {
  value: string;
  size?: number;
  ecc?: 'L' | 'M' | 'Q' | 'H';
  border?: number;
  alt?: string;
  className?: string;
}

export function QRCode({
  value,
  size = 192,
  ecc = 'M',
  border = 4,
  alt = 'QR Code',
  className,
  style,
  ...rest
}: QRCodeProps) {
  const { pathData, viewBoxSize } = useMemo(() => {
    if (!value) {
      return { pathData: '', viewBoxSize: 21 + border * 2 };
    }
    try {
      const selectedEcc = ECC_MAP[ecc] ?? QrCodeEcc.MEDIUM;
      const qr = QrCode.encodeText(value, selectedEcc);
      const parts: string[] = [];
      for (let y = 0; y < qr.size; y++) {
        for (let x = 0; x < qr.size; x++) {
          if (qr.getModule(x, y)) {
            parts.push(`M${x + border},${y + border}h1v1h-1z`);
          }
        }
      }
      return {
        pathData: parts.join(''),
        viewBoxSize: qr.size + border * 2,
      };
    } catch {
      return { pathData: '', viewBoxSize: 21 + border * 2 };
    }
  }, [value, ecc, border]);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      width={size}
      height={size}
      role="img"
      aria-label={alt}
      className={className}
      style={{
        display: 'block',
        maxWidth: '100%',
        height: 'auto',
        background: '#ffffff',
        borderRadius: 8,
        ...style,
      }}
      shapeRendering="crispEdges"
      {...rest}
    >
      <rect width="100%" height="100%" fill="#ffffff" />
      <path d={pathData} fill="#000000" />
    </svg>
  );
}
