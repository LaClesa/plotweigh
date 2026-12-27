import type { TicketWithDetails } from './types';

const CSV_HEADERS = [
  'Ticket Code',
  'Weighed At',
  'Farmer Code',
  'Farmer Name',
  'Plot Label',
  'Area (ha)',
  'Weight (kg)',
  'Buyer',
  'Notes',
];

function escapeCSVField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function toRow(fields: Array<string | number | null | undefined>): string {
  return fields.map((field) => escapeCSVField(field === null || field === undefined ? '' : String(field))).join(',');
}

function formatWeighedAt(weighedAt: string | Date): string {
  const date = weighedAt instanceof Date ? weighedAt : new Date(weighedAt);
  return date.toISOString();
}

export function ticketsToCSV(tickets: TicketWithDetails[]): string {
  const lines = [toRow(CSV_HEADERS)];
  for (const ticket of tickets) {
    lines.push(
      toRow([
        ticket.ticketCode,
        formatWeighedAt(ticket.weighedAt),
        ticket.farmer.code,
        ticket.farmer.name,
        ticket.plot.label,
        ticket.plot.areaHectares,
        ticket.weightKg,
        ticket.buyerName,
        ticket.notes ?? '',
      ]),
    );
  }
  // CRLF per RFC 4180 so Excel on Windows doesn't mangle the export
  return lines.join('\r\n') + '\r\n';
}
