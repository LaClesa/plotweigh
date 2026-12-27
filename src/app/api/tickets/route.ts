import { NextRequest, NextResponse } from 'next/server';
import { createTicket, listTickets } from '@/lib/ticketRepo';
import type { NewTicketInput } from '@/lib/types';

function isInvalidTextRepresentation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === '22P02'
  );
}

function isForeignKeyViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === '23503'
  );
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const day = searchParams.get('day') ?? undefined;
  const buyerName = searchParams.get('buyer') ?? undefined;

  try {
    const tickets = await listTickets({ day, buyerName });
    return NextResponse.json(tickets);
  } catch (err) {
    if (isInvalidTextRepresentation(err)) {
      return NextResponse.json({ error: 'Invalid day filter' }, { status: 400 });
    }
    console.error('Failed to list tickets', err);
    return NextResponse.json({ error: 'Failed to list tickets' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let body: Partial<NewTicketInput>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { farmerId, plotId, weightKg, buyerName, notes, weighedAt } = body;

  if (!farmerId || typeof farmerId !== 'string') {
    return NextResponse.json({ error: 'farmerId is required' }, { status: 400 });
  }
  if (!plotId || typeof plotId !== 'string') {
    return NextResponse.json({ error: 'plotId is required' }, { status: 400 });
  }
  if (typeof weightKg !== 'number' || !Number.isFinite(weightKg) || weightKg <= 0) {
    return NextResponse.json({ error: 'weightKg must be a positive number' }, { status: 400 });
  }
  if (!buyerName || typeof buyerName !== 'string' || buyerName.trim().length === 0) {
    return NextResponse.json({ error: 'buyerName is required' }, { status: 400 });
  }
  if (notes !== undefined && notes !== null && typeof notes !== 'string') {
    return NextResponse.json({ error: 'notes must be a string' }, { status: 400 });
  }
  if (weighedAt !== undefined && typeof weighedAt !== 'string') {
    return NextResponse.json({ error: 'weighedAt must be an ISO date string' }, { status: 400 });
  }

  try {
    const ticket = await createTicket({
      farmerId,
      plotId,
      weightKg,
      buyerName: buyerName.trim(),
      notes: typeof notes === 'string' ? notes : null,
      weighedAt: typeof weighedAt === 'string' ? weighedAt : undefined,
    });
    return NextResponse.json(ticket, { status: 201 });
  } catch (err) {
    if (isInvalidTextRepresentation(err)) {
      return NextResponse.json({ error: 'farmerId or plotId is not a valid identifier' }, { status: 400 });
    }
    if (isForeignKeyViolation(err)) {
      return NextResponse.json(
        { error: 'farmerId or plotId does not match a registered farmer/plot' },
        { status: 404 }
      );
    }
    console.error('Failed to create ticket', err);
    return NextResponse.json({ error: 'Failed to create ticket' }, { status: 500 });
  }
}
