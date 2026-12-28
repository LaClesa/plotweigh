import { NextRequest, NextResponse } from 'next/server';
import {
  getFarmerById,
  updateFarmer,
  createPlot,
  updatePlot,
  assertPlotBelongsToFarmer,
  FarmerNotFoundError,
  PlotNotFoundError,
  DuplicateFarmerCodeError,
} from '@/lib/farmerRepo';
import { parseGeoJSONPolygon, InvalidPolygonError } from '@/lib/geo';
import { PlotFarmerMismatchError } from '@/lib/types';
import type { UpdateFarmerInput, GeoJSONPolygon } from '@/lib/types';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/** A plot as the registry page sends it: an existing plot has an id, a new one does not. */
interface PlotEdit {
  id?: string;
  name: string;
  polygon: unknown;
}

type PatchBody = UpdateFarmerInput & { plots?: PlotEdit[] };

// Postgres raises 22P02 when the id isn't a well-formed UUID, which happens whenever
// a stale link or manual URL edit points at a farmer that never existed.
function isInvalidTextRepresentation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '22P02';
}

function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { id } = await params;

  try {
    const farmer = await getFarmerById(id);
    if (!farmer) {
      return NextResponse.json({ error: 'Farmer not found' }, { status: 404 });
    }
    return NextResponse.json(farmer);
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

  let body: PatchBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (body.plots !== undefined && !Array.isArray(body.plots)) {
    return NextResponse.json({ error: 'plots must be an array' }, { status: 400 });
  }

  try {
    // Check every plot before writing anything, so a bad polygon or a plot that
    // belongs to someone else cannot leave the farmer half-saved.
    const plots: { id?: string; plotCode: string; geojson: GeoJSONPolygon }[] = [];
    for (const [index, plot] of (body.plots ?? []).entries()) {
      const plotCode = typeof plot?.name === 'string' ? plot.name.trim() : '';
      if (!plotCode) {
        return NextResponse.json({ error: `Plot ${index + 1} needs a name` }, { status: 400 });
      }
      const geojson = parseGeoJSONPolygon(plot.polygon);
      if (plot.id) await assertPlotBelongsToFarmer(plot.id, id);
      plots.push({ id: plot.id, plotCode, geojson });
    }

    await updateFarmer(id, body);
    for (const plot of plots) {
      if (plot.id) {
        await updatePlot(plot.id, { plotCode: plot.plotCode, geojson: plot.geojson });
      } else {
        await createPlot({ farmerId: id, plotCode: plot.plotCode, geojson: plot.geojson });
      }
    }

    const farmer = await getFarmerById(id);
    if (!farmer) throw new FarmerNotFoundError(id);
    return NextResponse.json(farmer);
  } catch (err) {
    if (err instanceof FarmerNotFoundError || err instanceof PlotNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof DuplicateFarmerCodeError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof PlotFarmerMismatchError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof InvalidPolygonError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (isUniqueViolation(err)) {
      return NextResponse.json({ error: 'Another plot already uses that name' }, { status: 409 });
    }
    if (isInvalidTextRepresentation(err)) {
      return NextResponse.json({ error: 'Invalid farmer id' }, { status: 400 });
    }
    console.error('Failed to update farmer', err);
    return NextResponse.json({ error: 'Failed to update farmer' }, { status: 500 });
  }
}
