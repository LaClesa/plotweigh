import { NextRequest, NextResponse } from 'next/server';
import { searchFarmers, listFarmers, createFarmer, DuplicateFarmerCodeError } from '@/lib/farmerRepo';
import type { NewFarmerInput } from '@/lib/types';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q');
  const limitParam = searchParams.get('limit');

  let limit: number | undefined;
  if (limitParam !== null) {
    limit = Number(limitParam);
    if (!Number.isFinite(limit) || limit <= 0) {
      return NextResponse.json({ error: 'limit must be a positive number' }, { status: 400 });
    }
  }

  try {
    const farmers = q && q.trim().length > 0 ? await searchFarmers(q, limit) : await listFarmers();
    return NextResponse.json({ farmers });
  } catch (err) {
    console.error('Failed to list farmers', err);
    return NextResponse.json({ error: 'Failed to list farmers' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let body: NewFarmerInput;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body.farmerCode?.trim() || !body.name?.trim()) {
    return NextResponse.json({ error: 'farmerCode and name are required' }, { status: 400 });
  }

  try {
    const farmer = await createFarmer(body);
    return NextResponse.json({ farmer }, { status: 201 });
  } catch (err) {
    if (err instanceof DuplicateFarmerCodeError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    console.error('Failed to create farmer', err);
    return NextResponse.json({ error: 'Failed to create farmer' }, { status: 500 });
  }
}
