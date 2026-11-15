import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QRCode } from '@/components/qr-code';
import { QrCode, QrCodeEcc } from '@/lib/qrcodegen';

describe('QRCode Component and Generator', () => {
  it('generates a valid QR code for standard TOTP auth URIs', () => {
    const totpUri =
      'otpauth://totp/ScottERP:principal%40scott.edu.pk?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=ScottERP&algorithm=SHA1&digits=6&period=30';
    const qr = QrCode.encodeText(totpUri, QrCodeEcc.MEDIUM);
    expect(qr.size).toBeGreaterThanOrEqual(21);
    expect(qr.getModule(0, 0)).toBe(true); // Finder pattern top-left is black
    expect(qr.getModule(qr.size - 1, 0)).toBe(true); // Finder pattern top-right
    expect(qr.getModule(0, qr.size - 1)).toBe(true); // Finder pattern bottom-left
  });

  it('renders SVG with correct attributes, accessibility label, and path data', () => {
    const totpUri =
      'otpauth://totp/ScottERP:admin%40scott.edu.pk?secret=MFRGGZDFMY2TMNDB&issuer=ScottERP&algorithm=SHA1&digits=6&period=30';
    const html = renderToStaticMarkup(
      <QRCode value={totpUri} size={200} alt="Scott ERP Authenticator QR Code" />,
    );

    expect(html).toContain('<svg');
    expect(html).toContain('viewBox=');
    expect(html).toContain('width="200"');
    expect(html).toContain('height="200"');
    expect(html).toContain('aria-label="Scott ERP Authenticator QR Code"');
    expect(html).toContain('<rect width="100%" height="100%" fill="#ffffff"');
    expect(html).toContain('<path d="M');
    expect(html).toContain('fill="#000000"');
  });

  it('handles empty value gracefully', () => {
    const html = renderToStaticMarkup(<QRCode value="" />);
    expect(html).toContain('<svg');
    expect(html).toContain('<path d=""');
  });
});
