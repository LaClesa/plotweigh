import { query } from './db';
import { nextTicketCode } from './ticketId';
import { assertPlotBelongsToFarmer } from './farmerRepo';
import type { NewTicketInput, TicketFilter, TicketWithDetails } from './types';

interface TicketRow {
  id: string;
  ticket_code: string;
  farmer_id: string;
  plot_id: string;
  buyer: string;
  weight_kg: string;
  weighed_at: string;
  notes: string | null;
  created_at: string;
  farmer_name: string;
  farmer_code: string;
  plot_label: string;
}

const UNIQUE_VIOLATION = '23505';
const MAX_SEQUENCE_RETRIES = 5;

const TICKET_SELECT = `
  SELECT t.id, t.ticket_code, t.farmer_id, t.plot_id, t.buyer_name AS buyer, t.weight_kg, t.weighed_at, t.notes, t.created_at,
         f.name AS farmer_name, f.farmer_code AS farmer_code, p.plot_code AS plot_label
  FROM tickets t
  JOIN farmers f ON f.id = t.farmer_id
  JOIN plots p ON p.id = t.plot_id
`;

function hasPgErrorCode(err: unknown, code: string): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && (err as { code: unknown }).code === code;
}

function mapTicketRow(row: TicketRow): TicketWithDetails {
  return {
    id: row.id,
    ticketCode: row.ticket_code,
    farmerId: row.farmer_id,
    plotId: row.plot_id,
    buyer: row.buyer,
    weightKg: Number(row.weight_kg),
    weighedAt: row.weighed_at,
    notes: row.notes,
    createdAt: row.created_at,
    farmerName: row.farmer_name,
    farmerCode: row.farmer_code,
    plotLabel: row.plot_label,
  };
}

async function countTicketsForDay(dateStamp: string): Promise<number> {
  const result = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM tickets WHERE ticket_code LIKE $1`,
    [`TKT-${dateStamp}-%`],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Count query did not return a row');
  return Number(row.count);
}

export async function getTicketById(id: string): Promise<TicketWithDetails | null> {
  const result = await query<TicketRow>(`${TICKET_SELECT} WHERE t.id = $1`, [id]);
  const row = result.rows[0];
  return row ? mapTicketRow(row) : null;
}

export async function listTickets(filter: TicketFilter = {}): Promise<TicketWithDetails[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filter.day) {
    params.push(filter.day);
    conditions.push(`t.weighed_at::date = $${params.length}::date`);
  }
  if (filter.buyer) {
    params.push(filter.buyer);
    conditions.push(`t.buyer_name = $${params.length}`);
  }
  if (filter.farmerId) {
    params.push(filter.farmerId);
    conditions.push(`t.farmer_id = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await query<TicketRow>(`${TICKET_SELECT} ${whereClause} ORDER BY t.weighed_at DESC`, params);
  return result.rows.map(mapTicketRow);
}

export async function createTicket(input: NewTicketInput): Promise<TicketWithDetails> {
  const weighedAt = input.weighedAt ? new Date(input.weighedAt) : new Date();
  if (Number.isNaN(weighedAt.getTime())) {
    throw new Error('weighedAt must be a valid date');
  }
  if (!(input.weightKg > 0)) {
    throw new Error('weightKg must be a positive number');
  }

  await assertPlotBelongsToFarmer(input.plotId, input.farmerId);

  for (let attempt = 0; attempt < MAX_SEQUENCE_RETRIES; attempt += 1) {
    const ticketCode = await nextTicketCode(countTicketsForDay, weighedAt);
    try {
      const inserted = await query<{ id: string }>(
        `INSERT INTO tickets (ticket_code, farmer_id, plot_id, buyer_name, weight_kg, weighed_at, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        [ticketCode, input.farmerId, input.plotId, input.buyer, input.weightKg, weighedAt.toISOString(), input.notes ?? null],
      );
      const insertedRow = inserted.rows[0];
      if (!insertedRow) throw new Error('Ticket insert did not return a row');
      const ticket = await getTicketById(insertedRow.id);
      if (!ticket) throw new Error('Ticket vanished immediately after insert');
      return ticket;
    } catch (err) {
      // Two weighbridge entries landing in the same instant can race for the same daily sequence;
      // retrying re-reads the count and allocates the next free code instead of failing the weigh-in.
      if (hasPgErrorCode(err, UNIQUE_VIOLATION) && attempt < MAX_SEQUENCE_RETRIES - 1) continue;
      throw err;
    }
  }
  throw new Error('Could not allocate a unique ticket code after several attempts');
}
