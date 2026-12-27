import { NextRequest, NextResponse } from 'next/server';
import { listTickets } from '@/lib/ticketRepo';
import { ticketsToCSV } from '@/lib/csvExport';

function isInvalidTextRepresentation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === '22P02'
  );
}

// Filename is built from user-controlled query params, so strip everything
// except alnum/hyphen before it reaches the Content-Disposition header.
function sanitizeForFilename(value: string): string {
  return value.replace(/[^a-zA-Z0-9-]+/g, '_');
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const day = searchParams.get('day') ?? undefined;
  const buyerName = searchParams.get('buyer') ?? undefined;

  try {
    const tickets = await listTickets({ day, buyerName });
    const csv = ticketsToCSV(tickets);

    const parts = ['tickets', day, buyerName].filter(
      (part): part is string => typeof part === 'string' && part.length > 0
    );
    const filename = `${sanitizeForFilename(parts.join('-') || 'all')}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    if (isInvalidTextRepresentation(err)) {
      return NextResponse.json({ error: 'Invalid day filter' }, { status: 400 });
    }
    console.error('Failed to export tickets', err);
    return NextResponse.json({ error: 'Failed to export tickets' }, { status: 500 });
  }
}
