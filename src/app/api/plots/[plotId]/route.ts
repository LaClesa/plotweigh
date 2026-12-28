import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface RouteParams {
  params: Promise<{ plotId: string }>;
}

// Column names follow db/schema.sql: plots.plot_code, plots.geom, plots.area_ha
// and farmers.farmer_code.
interface PlotWithFarmerRow {
  id: string;
  farmer_id: string;
  plot_code: string;
  geojson: string;
  area_ha: string | null;
  farmer_code: string;
  farmer_name: string;
}

function isInvalidTextRepresentation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '22P02';
}

/** The plot, its boundary and its farmer, in the shape the plot check page reads. */
export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { plotId } = await params;

  try {
    const result = await query<PlotWithFarmerRow>(
      `SELECT
         p.id,
         p.farmer_id,
         p.plot_code,
         ST_AsGeoJSON(p.geom) AS geojson,
         p.area_ha,
         f.farmer_code,
         f.name AS farmer_name
       FROM plots p
       JOIN farmers f ON f.id = p.farmer_id
       WHERE p.id = $1`,
      [plotId]
    );

    const row = result.rows[0];
    if (!row) {
      return NextResponse.json({ error: 'Plot not found' }, { status: 404 });
    }

    return NextResponse.json({
      id: row.id,
      name: row.plot_code,
      areaHectares: row.area_ha !== null ? Number(row.area_ha) : null,
      polygon: JSON.parse(row.geojson),
      farmer: {
        id: row.farmer_id,
        code: row.farmer_code,
        name: row.farmer_name,
      },
    });
  } catch (err) {
    if (isInvalidTextRepresentation(err)) {
      return NextResponse.json({ error: 'Invalid plot id' }, { status: 400 });
    }
    console.error('Failed to fetch plot', err);
    return NextResponse.json({ error: 'Failed to fetch plot' }, { status: 500 });
  }
}
