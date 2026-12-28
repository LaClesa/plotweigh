import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PlotFarmerMismatchError } from './types';

const queryMock = vi.fn();
vi.mock('./db', () => ({
  query: (...args: unknown[]) => queryMock(...args),
}));

const assertPlotBelongsToFarmerMock = vi.fn();
vi.mock('./farmerRepo', () => ({
  assertPlotBelongsToFarmer: (...args: unknown[]) => assertPlotBelongsToFarmerMock(...args),
}));

import { createTicket, listTickets, getTicketById } from './ticketRepo';

const SAMPLE_TICKET_ROW = {
  id: 'ticket-1',
  ticket_code: 'TKT-20260305-0001',
  farmer_id: 'farmer-1',
  plot_id: 'plot-1',
  buyer: 'Acme Rubber Co',
  weight_kg: '120.5',
  weighed_at: '2026-03-05T10:00:00.000Z',
  notes: null,
  created_at: '2026-03-05T10:00:00.000Z',
  farmer_name: 'Jane Doe',
  farmer_code: 'F-001',
  plot_label: 'North Field',
};

beforeEach(() => {
  queryMock.mockReset();
  assertPlotBelongsToFarmerMock.mockReset();
});

describe('listTickets', () => {
  it('filters by day using a parameterized date comparison', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] });

    await listTickets({ day: '2026-03-05' });

    const [sql, params] = queryMock.mock.calls[0]!;
    expect(sql).toMatch(/weighed_at::date = \$1::date/);
    expect(params).toEqual(['2026-03-05']);
  });

  it('filters by buyer with its own bound parameter', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] });

    await listTickets({ buyer: 'Acme Rubber Co' });

    const [sql, params] = queryMock.mock.calls[0]!;
    expect(sql).toMatch(/t\.buyer_name = \$1/);
    expect(params).toEqual(['Acme Rubber Co']);
  });

  it('combines day and farmer filters with AND, using distinct parameter positions', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] });

    await listTickets({ day: '2026-03-05', farmerId: 'farmer-1' });

    const [sql, params] = queryMock.mock.calls[0]!;
    expect(sql).toMatch(/weighed_at::date = \$1::date AND t\.farmer_id = \$2/);
    expect(params).toEqual(['2026-03-05', 'farmer-1']);
  });

  it('omits the WHERE clause entirely when no filters are given', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] });

    await listTickets();

    const [sql] = queryMock.mock.calls[0]!;
    expect(sql).not.toMatch(/WHERE/);
  });

  it('maps rows into TicketWithDetails including farmer and plot labels', async () => {
    queryMock.mockResolvedValueOnce({ rows: [SAMPLE_TICKET_ROW] });

    const [ticket] = await listTickets();
    if (!ticket) throw new Error('expected a ticket');

    expect(ticket.weightKg).toBe(120.5);
    expect(ticket.farmerName).toBe('Jane Doe');
    expect(ticket.plotLabel).toBe('North Field');
  });
});

describe('getTicketById', () => {
  it('returns null when no ticket matches the id', async () => {
    queryMock.mockResolvedValueOnce({ rows: [] });

    expect(await getTicketById('missing')).toBeNull();
  });
});

describe('createTicket', () => {
  it('rejects non-positive weight before touching the database or checking plot linkage', async () => {
    await expect(
      createTicket({ farmerId: 'farmer-1', plotId: 'plot-1', buyer: 'Acme Rubber Co', weightKg: 0 }),
    ).rejects.toThrow(/weightKg/);

    expect(assertPlotBelongsToFarmerMock).not.toHaveBeenCalled();
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('rejects ticket creation when the plot does not belong to the farmer', async () => {
    assertPlotBelongsToFarmerMock.mockRejectedValueOnce(new PlotFarmerMismatchError('plot-1', 'farmer-1'));

    await expect(
      createTicket({ farmerId: 'farmer-1', plotId: 'plot-1', buyer: 'Acme Rubber Co', weightKg: 120 }),
    ).rejects.toThrow(PlotFarmerMismatchError);

    expect(queryMock).not.toHaveBeenCalled();
  });

  it('creates a ticket after confirming farmer-plot linkage', async () => {
    assertPlotBelongsToFarmerMock.mockResolvedValueOnce({ id: 'plot-1', farmerId: 'farmer-1' });

    queryMock.mockImplementation(async (sql: string) => {
      if (sql.includes('COUNT(*)')) return { rows: [{ count: '0' }] };
      if (sql.includes('INSERT INTO tickets')) return { rows: [{ id: 'ticket-1' }] };
      if (sql.includes('FROM tickets t')) return { rows: [SAMPLE_TICKET_ROW] };
      throw new Error(`Unexpected query: ${sql}`);
    });

    const ticket = await createTicket({
      farmerId: 'farmer-1',
      plotId: 'plot-1',
      buyer: 'Acme Rubber Co',
      weightKg: 120.5,
      weighedAt: '2026-03-05T10:00:00.000Z',
    });

    expect(assertPlotBelongsToFarmerMock).toHaveBeenCalledWith('plot-1', 'farmer-1');
    expect(ticket.ticketCode).toBe('TKT-20260305-0001');
    expect(ticket.farmerName).toBe('Jane Doe');
    expect(ticket.weightKg).toBe(120.5);
  });

  it('retries ticket code allocation when a concurrent insert collides on the daily sequence', async () => {
    assertPlotBelongsToFarmerMock.mockResolvedValueOnce({ id: 'plot-1', farmerId: 'farmer-1' });

    let insertAttempts = 0;
    queryMock.mockImplementation(async (sql: string) => {
      if (sql.includes('COUNT(*)')) return { rows: [{ count: '0' }] };
      if (sql.includes('INSERT INTO tickets')) {
        insertAttempts += 1;
        if (insertAttempts === 1) {
          const err = new Error('duplicate key value violates unique constraint') as Error & { code: string };
          err.code = '23505';
          throw err;
        }
        return { rows: [{ id: 'ticket-2' }] };
      }
      if (sql.includes('FROM tickets t')) return { rows: [{ ...SAMPLE_TICKET_ROW, id: 'ticket-2' }] };
      throw new Error(`Unexpected query: ${sql}`);
    });

    const ticket = await createTicket({
      farmerId: 'farmer-1',
      plotId: 'plot-1',
      buyer: 'Acme Rubber Co',
      weightKg: 120.5,
      weighedAt: '2026-03-05T10:00:00.000Z',
    });

    expect(insertAttempts).toBe(2);
    expect(ticket.id).toBe('ticket-2');
  });

  it('propagates a unique violation once retries are exhausted', async () => {
    assertPlotBelongsToFarmerMock.mockResolvedValue({ id: 'plot-1', farmerId: 'farmer-1' });

    queryMock.mockImplementation(async (sql: string) => {
      if (sql.includes('COUNT(*)')) return { rows: [{ count: '0' }] };
      if (sql.includes('INSERT INTO tickets')) {
        const err = new Error('duplicate key value violates unique constraint') as Error & { code: string };
        err.code = '23505';
        throw err;
      }
      throw new Error(`Unexpected query: ${sql}`);
    });

    await expect(
      createTicket({ farmerId: 'farmer-1', plotId: 'plot-1', buyer: 'Acme Rubber Co', weightKg: 120 }),
    ).rejects.toThrow();
  });
});
