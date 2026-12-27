import { NextRequest, NextResponse } from 'next/server';
import { getFarmerById, updateFarmer, FarmerNotFoundError, DuplicateFarmerCodeError } from '@/lib/farmerRepo';
import type { UpdateFarmerInput } from '@/lib/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

// Postgres raises 22P02 when the id isn't a well-formed UUID, which happens whenever
// a stale link or manual URL edit points at a farmer that never existed.
function isInvalidTextRepresentation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '22P02';
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { id } = await params;

  try {
    const farmer = await getFarmerById(id);
    if (!farmer) {
      return NextResponse.json({ error: 'Farmer not found' }, { status: 404 });
    }
    return NextResponse.json({ farmer });
  } catch (err) {
    if (isInvalidTextRepresentation(err)) {
      return NextResponse.json({ error: 'Invalid farmer id' }, { status: 400 });
    }
    console.error('Failed to fetch farmer', err);
    return NextResponse.json({ error: 'Failed to fetch farmer' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;

  let body: UpdateFarmerInput;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  try {
    const farmer = await updateFarmer(id, body);
    return NextResponse.json({ farmer });
  } catch (err) {
    if (err instanceof FarmerNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof DuplicateFarmerCodeError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (isInvalidTextRepresentation(err)) {
      return NextResponse.json({ error: 'Invalid farmer id' }, { status: 400 });
    }
    console.error('Failed to update farmer', err);
    return NextResponse.json({ error: 'Failed to update farmer' }, { status: 500 });
  }
}
