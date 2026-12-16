import { describe, expect, it } from 'vitest';
import { formatCompanyLabel, formatCompanyName } from './format-company.js';

describe('formatCompanyName', () => {
  it('returns the trimmed name when present', () => {
    expect(formatCompanyName('Acme Co.')).toBe('Acme Co.');
    expect(formatCompanyName('  Acme Co.  ')).toBe('Acme Co.');
  });

  it('returns the unified label for missing values', () => {
    expect(formatCompanyName(undefined)).toBe('(未設定)');
    expect(formatCompanyName(null)).toBe('(未設定)');
  });

  it('returns the unified label for empty or whitespace-only values', () => {
    expect(formatCompanyName('')).toBe('(未設定)');
    expect(formatCompanyName('   ')).toBe('(未設定)');
  });
});

describe('formatCompanyLabel', () => {
  it('shows the official name and the display name when the official name is present', () => {
    expect(formatCompanyLabel('Acme Co.', 'Acme', 'ID: 1')).toBe(
      'Acme Co. (ID: 1) [display_name: Acme]',
    );
    expect(formatCompanyLabel('Acme Co.', null, 'ID: 1')).toBe(
      'Acme Co. (ID: 1) [display_name: (未設定)]',
    );
  });

  it('shows only the display name when the official name is missing', () => {
    expect(formatCompanyLabel(undefined, 'Acme', 'ID: 1')).toBe('Acme (ID: 1)');
    expect(formatCompanyLabel(null, 'Acme', 'ID: 1')).toBe('Acme (ID: 1)');
    expect(formatCompanyLabel('  ', 'Acme', 'ID: 1')).toBe('Acme (ID: 1)');
  });

  it('labels the company as unset when both names are missing', () => {
    expect(formatCompanyLabel(undefined, undefined, 'ID: 1')).toBe('(未設定) (ID: 1)');
  });
});
