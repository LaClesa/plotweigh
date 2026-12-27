import { describe, it, expect } from 'vitest';
import { ticketsToCSV } from './csvExport';
import type { TicketWithDetails } from './types';

function makeTicket(overrides: Partial<TicketWithDetails> = {}): TicketWithDetails {
  return {
    id: 'ticket-1',
    ticketCode: 'TKT-20260305-0001',
    weighedAt: '2026-03-05T09:30:00.000Z',
    weightKg: 1234.5,
    buyerName: 'Acme Rubber Co',
    notes: null,
    farmer: { id: 'farmer-1', code: 'F-001', name: 'Jane Doe' },
    plot: { id: 'plot-1', label: 'Plot A', areaHectares: 2.5 },
    ...overrides,
  } as TicketWithDetails;
}

describe('ticketsToCSV', () => {
  it('writes a header row when given no tickets', () => {
    const csv = ticketsToCSV([]);
    expect(csv).toBe(
      'Ticket Code,Weighed At,Farmer Code,Farmer Name,Plot Label,Area (ha),Weight (kg),Buyer,Notes\r\n',
    );
  });

  it('serializes a basic ticket row', () => {
    const csv = ticketsToCSV([makeTicket()]);
    const lines = csv.split('\r\n');
    expect(lines[1]).toBe(
      'TKT-20260305-0001,2026-03-05T09:30:00.000Z,F-001,Jane Doe,Plot A,2.5,1234.5,Acme Rubber Co,',
    );
  });

  it('escapes fields containing commas', () => {
    const csv = ticketsToCSV([makeTicket({ buyerName: 'Acme, Rubber & Co' })]);
    expect(csv).toContain('"Acme, Rubber & Co"');
  });

  it('escapes fields containing double quotes by doubling them', () => {
    const csv = ticketsToCSV([makeTicket({ notes: 'Farmer said "ready for pickup"' })]);
    expect(csv).toContain('"Farmer said ""ready for pickup"""');
  });

  it('escapes fields containing newlines', () => {
    const csv = ticketsToCSV([makeTicket({ notes: 'line one\nline two' })]);
    expect(csv).toContain('"line one\nline two"');
  });

  it('renders null notes as an empty field, not the string "null"', () => {
    const csv = ticketsToCSV([makeTicket({ notes: null })]);
    const lines = csv.split('\r\n');
    expect(lines[1].endsWith(',')).toBe(true);
  });

  it('formats a Date instance for weighedAt as ISO', () => {
    const csv = ticketsToCSV([
      makeTicket({ weighedAt: new Date(Date.UTC(2026, 2, 5, 9, 30)) as unknown as string }),
    ]);
    expect(csv).toContain('2026-03-05T09:30:00.000Z');
  });

  it('joins multiple tickets with one row each', () => {
    const csv = ticketsToCSV([
      makeTicket({ ticketCode: 'TKT-20260305-0001' }),
      makeTicket({ ticketCode: 'TKT-20260305-0002' }),
    ]);
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('TKT-20260305-0001');
    expect(lines[2]).toContain('TKT-20260305-0002');
  });
});
