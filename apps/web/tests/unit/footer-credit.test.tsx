// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { Footer } from '@/components/layout/footer';
afterEach(cleanup);
it('keeps the institutional identity and labels the safe external developer credit', () => {
  render(<Footer contact={null} />);
  expect(screen.getByText(/Designed & Developed by/)).toBeTruthy();
  const credit = screen.getByRole('link', { name: /Hantalyze\s*\(opens in a new tab\)/ });
  expect(credit.getAttribute('href')).toBe('https://hantalyze.com');
  expect(credit.getAttribute('target')).toBe('_blank');
  expect(credit.getAttribute('rel')?.split(' ')).toEqual(
    expect.arrayContaining(['noopener', 'noreferrer']),
  );
  expect(screen.getByRole('link', { name: /The Scott\s*Science College.*home/ })).toBeTruthy();
});

it('preserves every navigation and approved contact destination in the four original groups', () => {
  // Isolated contact fixture; never stored or published as college information.
  const contact = {
    address: 'Approved source address, unchanged',
    phone: '+92 555 123456',
    email: 'office@example.invalid',
    socials: [],
    officeHours: [],
  };
  render(<Footer contact={contact} />);
  const explore = screen.getByRole('navigation', { name: 'Footer explore' });
  expect([...explore.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual([
    '/academics',
    '/admissions',
    '/news',
    '/gallery',
    '/faculty',
    '/careers',
  ]);
  const help = screen.getByRole('navigation', { name: 'Footer help' });
  expect([...help.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual([
    '/contact',
    '/faq',
    '/privacy',
    '/terms',
    '/report-a-problem',
  ]);
  expect(screen.getByText(contact.address).tagName).toBe('ADDRESS');
  expect(screen.getByRole('link', { name: contact.phone }).getAttribute('href')).toBe(
    'tel:+92555123456',
  );
  expect(screen.getByRole('link', { name: contact.email }).getAttribute('href')).toBe(
    'mailto:office@example.invalid',
  );
  expect(document.querySelector('.footer-grid')?.children).toHaveLength(4);
  expect(screen.getByText(/Take your next step/)).toBeTruthy();
  expect(screen.getByText(`© ${new Date().getFullYear()} The Scott Science College`)).toBeTruthy();
});

it('keeps the approved symbol immediately before Hantalyze inside one accessible external link', () => {
  const { container } = render(<Footer contact={null} />);
  const credit = screen.getByRole('link', { name: 'Hantalyze (opens in a new tab)' });
  const symbol = credit.querySelector('img')!;
  expect(symbol.getAttribute('src')).toBe('/brand/hantalyze-symbol.png');
  expect(symbol.getAttribute('alt')).toBe('');
  expect(symbol.getAttribute('width')).toBe('1254');
  expect(symbol.getAttribute('height')).toBe('1254');
  expect(symbol.getAttribute('loading')).toBe('lazy');
  expect(symbol.closest('[aria-hidden="true"]')).toBeTruthy();
  expect(symbol.closest('a')).toBe(credit);
  expect(credit.children[0].className).toBe('developer-credit-logo');
  expect(credit.children[1].textContent).toBe('Hantalyze');
  expect(container.querySelector('.developer-credit')?.querySelectorAll('a')).toHaveLength(1);
  expect(credit.textContent).toBe('Hantalyze (opens in a new tab)');
  expect(container.querySelector('.footer-grid .developer-credit-logo')).toBeNull();
});

it('binds the owner-approved private-repository logo to the exact supplied PNG without changing its pixels', () => {
  const manifest = JSON.parse(readFileSync(resolve('../../content/brand-assets.json'), 'utf8'));
  const asset = manifest.assets[0];
  const bytes = readFileSync(resolve('../..', asset.storage));
  expect(asset.sourceType).toBe('owner-supplied-original');
  expect(asset.rightsStatus).toBe('owner-authorized-local-footer-and-named-private-repository-use');
  expect(asset.publication).toContain('private umarazamdev/the-scott-science-college repository');
  expect(asset.publication).toContain('No unrelated public-distribution rights');
  expect(asset.destination).toBe('https://hantalyze.com');
  expect(asset.sha256).toBe('cf3592ca9a954f0695da5328d83e15a40eb7c6e9daad6150e57cf010a40dfd45');
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(asset.sha256);
  expect(bytes.length).toBe(asset.bytes);
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(bytes.readUInt32BE(16)).toBe(asset.width);
  expect(bytes.readUInt32BE(20)).toBe(asset.height);
});
