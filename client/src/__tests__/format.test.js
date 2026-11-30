import { describe, expect, it } from 'vitest';
import { formatDate, parseDigits, rupiah, thousands } from '../format.js';

describe('format', () => {
  it('formats rupiah with thousands separators', () => {
    expect(rupiah(3650000)).toBe('Rp 3,650,000');
    expect(rupiah(0)).toBe('Rp 0');
  });
  it('invalid values count as zero', () => {
    expect(rupiah(undefined)).toBe('Rp 0');
    expect(rupiah('abc')).toBe('Rp 0');
  });
  it('thousands is empty for empty input', () => {
    expect(thousands('')).toBe('');
    expect(thousands(null)).toBe('');
    expect(thousands(1500000)).toBe('1,500,000');
  });
  it('parseDigits extracts digits from free text', () => {
    expect(parseDigits('1,500,000')).toBe(1500000);
    expect(parseDigits('Rp 2 000')).toBe(2000);
    expect(parseDigits('')).toBeNull();
    expect(parseDigits('abc')).toBeNull();
  });
  it('formatDate returns a dash for empty or invalid dates', () => {
    expect(formatDate(null)).toBe('-');
    expect(formatDate('bukan-tanggal')).toBe('-');
    expect(formatDate('2026-02-05')).toContain('2026');
  });
});

import { benefitSummary, periodLabel } from '../format.js';

describe('english labels', () => {
  it('formats the fiscal period', () => {
    expect(periodLabel(2026)).toBe('Apr 2026 – Mar 2027');
  });
  it('summarises a request in English', () => {
    expect(benefitSummary({ leave: true, daysLeave: 6, medical: true, termlife: true })).toBe('Annual Leave 6 days, Medical, Termlife');
    expect(benefitSummary({ leave: true, daysLeave: 1 })).toBe('Annual Leave 1 day');
  });
});
