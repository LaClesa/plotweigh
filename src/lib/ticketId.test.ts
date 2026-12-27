import { describe, it, expect, vi } from 'vitest';
import {
  formatTicketCode,
  isValidTicketCode,
  parseTicketCode,
  nextTicketCode,
  TICKET_CODE_PATTERN,
} from './ticketId';

describe('formatTicketCode', () => {
  it('formats date and sequence into TKT-YYYYMMDD-NNNN', () => {
    const date = new Date(Date.UTC(2026, 2, 5));
    expect(formatTicketCode(date, 1)).toBe('TKT-20260305-0001');
  });

  it('pads sequence numbers of varying width to four digits', () => {
    const date = new Date(Date.UTC(2026, 0, 1));
    expect(formatTicketCode(date, 7)).toBe('TKT-20260101-0007');
    expect(formatTicketCode(date, 42)).toBe('TKT-20260101-0042');
    expect(formatTicketCode(date, 9999)).toBe('TKT-20260101-9999');
  });

  it('uses UTC date fields so the caller local timezone cannot shift the day stamp', () => {
    const date = new Date(Date.UTC(2026, 11, 31, 23, 59));
    expect(formatTicketCode(date, 1)).toBe('TKT-20261231-0001');
  });

  it('produced codes match the published TICKET_CODE_PATTERN', () => {
    const date = new Date(Date.UTC(2026, 5, 15));
    expect(TICKET_CODE_PATTERN.test(formatTicketCode(date, 3))).toBe(true);
  });
});

describe('isValidTicketCode', () => {
  it('accepts a well-formed code', () => {
    expect(isValidTicketCode('TKT-20260305-0001')).toBe(true);
  });

  it.each([
    'TKT-2026035-0001',
    'TKT-20260305-001',
    'tkt-20260305-0001',
    'TKT-20260305-00011',
    'XYZ-20260305-0001',
    'TKT-20260305-abcd',
    '',
  ])('rejects malformed code: %s', (code) => {
    expect(isValidTicketCode(code)).toBe(false);
  });
});

describe('parseTicketCode', () => {
  it('extracts the date stamp and sequence as a number', () => {
    expect(parseTicketCode('TKT-20260305-0042')).toEqual({
      dateStamp: '20260305',
      sequence: 42,
    });
  });

  it('throws rather than returning partial data for a malformed code', () => {
    expect(() => parseTicketCode('not-a-ticket-code')).toThrow();
  });

  it('round-trips with formatTicketCode', () => {
    const date = new Date(Date.UTC(2026, 7, 9));
    const code = formatTicketCode(date, 123);
    expect(parseTicketCode(code)).toEqual({ dateStamp: '20260809', sequence: 123 });
  });
});

describe('nextTicketCode', () => {
  it('allocates sequence existingCount + 1 for the given day', async () => {
    const countTicketsForDay = vi.fn().mockResolvedValue(5);
    const date = new Date(Date.UTC(2026, 2, 5));

    const code = await nextTicketCode(countTicketsForDay, date);

    expect(code).toBe('TKT-20260305-0006');
    expect(countTicketsForDay).toHaveBeenCalledWith('20260305');
  });

  it('starts at 0001 when no tickets exist yet for the day', async () => {
    const countTicketsForDay = vi.fn().mockResolvedValue(0);
    const date = new Date(Date.UTC(2026, 2, 5));

    expect(await nextTicketCode(countTicketsForDay, date)).toBe('TKT-20260305-0001');
  });

  it('produces distinct, increasing codes for two sequential calls on the same day', async () => {
    let count = 0;
    const countTicketsForDay = vi.fn().mockImplementation(async () => count);
    const date = new Date(Date.UTC(2026, 2, 5));

    const first = await nextTicketCode(countTicketsForDay, date);
    count += 1;
    const second = await nextTicketCode(countTicketsForDay, date);

    expect(first).not.toBe(second);
    expect(parseTicketCode(second).sequence).toBe(parseTicketCode(first).sequence + 1);
  });

  it('rejects once the daily sequence would exceed 9999', async () => {
    const countTicketsForDay = vi.fn().mockResolvedValue(9999);
    const date = new Date(Date.UTC(2026, 2, 5));

    await expect(nextTicketCode(countTicketsForDay, date)).rejects.toThrow();
  });

  it('defaults to the current date when none is supplied', async () => {
    const countTicketsForDay = vi.fn().mockResolvedValue(0);

    const code = await nextTicketCode(countTicketsForDay);

    expect(isValidTicketCode(code)).toBe(true);
  });
});
