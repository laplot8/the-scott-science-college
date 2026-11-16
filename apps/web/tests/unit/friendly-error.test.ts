import { describe, it, expect } from 'vitest';
import { formatFriendlyError } from '@/lib/friendly-error';

describe('Web Studio Human-Friendly Error Formatter', () => {
  it('translates duplicate slug errors into clear guidance', () => {
    const err = new Error(
      'E11000 duplicate key error collection: scott.websiterecords index: slug_1',
    );
    const result = formatFriendlyError(err);
    expect(result.message).toContain('URL title already exists');
  });

  it('translates duplicate email errors into clear guidance', () => {
    const err = new Error(
      'E11000 duplicate key error collection: scott.editorialusers index: email_1',
    );
    const result = formatFriendlyError(err);
    expect(result.message).toContain('email address is already registered');
  });

  it('translates connection errors into polite advice', () => {
    const err = new Error('Failed to fetch at async request');
    const result = formatFriendlyError(err);
    expect(result.message).toContain('Unable to connect to the server');
  });

  it('translates 401 and 403 errors', () => {
    const unauth = new Error('Authentication required');
    expect(formatFriendlyError(unauth).message).toContain('session has expired');

    const forbidden = new Error('Forbidden: Editor cannot publish');
    expect(formatFriendlyError(forbidden).message).toContain('permission');
  });

  it('formats Zod field issues with friendly required and regex messages', () => {
    const zodError = {
      issues: [
        { code: 'invalid_type', path: ['title'], received: 'undefined' },
        { code: 'custom', path: ['publishDate'], message: 'regex failed' },
      ],
    };
    const result = formatFriendlyError(zodError);
    expect(result.fieldErrors?.['title']).toBe('This field is required.');
    expect(result.fieldErrors?.['publishDate']).toContain('valid format');
  });
});
