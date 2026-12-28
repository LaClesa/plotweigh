const TICKET_CODE_PREFIX = 'TKT';
const MAX_DAILY_SEQUENCE = 9999;

// Matches formatTicketCode's output: TKT-YYYYMMDD-NNNN
export const TICKET_CODE_PATTERN = /^TKT-(\d{8})-(\d{4})$/;

function formatDateStamp(date: Date): string {
  // UTC, not local time: the weighbridge server's local timezone could shift
  // across a day boundary differently from the farm region, which would
  // either split one physical day across two codes or collide two days into
  // one. UTC keeps the stamp deterministic regardless of server TZ config.
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

export function formatTicketCode(date: Date, sequence: number): string {
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new RangeError(`Ticket sequence must be a positive integer, got ${sequence}`);
  }
  if (sequence > MAX_DAILY_SEQUENCE) {
    throw new RangeError(
      `Ticket sequence ${sequence} exceeds the 4-digit daily capacity of ${MAX_DAILY_SEQUENCE}`,
    );
  }

  const datePart = formatDateStamp(date);
  const seqPart = String(sequence).padStart(4, '0');
  return `${TICKET_CODE_PREFIX}-${datePart}-${seqPart}`;
}

export function isValidTicketCode(code: string): boolean {
  return TICKET_CODE_PATTERN.test(code);
}

export function parseTicketCode(code: string): { dateStamp: string; sequence: number } {
  const match = TICKET_CODE_PATTERN.exec(code);
  if (!match) {
    throw new Error(`Not a valid ticket code: "${code}"`);
  }
  const [, dateStamp, sequencePart] = match;
  if (!dateStamp || !sequencePart) {
    throw new Error(`Not a valid ticket code: "${code}"`);
  }
  return { dateStamp, sequence: Number(sequencePart) };
}

// The daily count must come from a query the caller runs inside the same
// transaction/lock that inserts the ticket row, or two weighbridge clerks
// submitting at once can both read the same count and collide on one code.
export async function nextTicketCode(
  countTicketsForDay: (dateStamp: string) => Promise<number>,
  date: Date = new Date(),
): Promise<string> {
  const dateStamp = formatDateStamp(date);
  const existingCount = await countTicketsForDay(dateStamp);
  return formatTicketCode(date, existingCount + 1);
}
