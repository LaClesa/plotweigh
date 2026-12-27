import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface RouteParams {
  params: Promise<{ plotId: string }>;
}

interface PlotWithFarmerRow {
  id: string;
  farmer_id: string;
  label: string;
  polygon_geojson: string;
  area_hectares: string | null;
  created_at: string;
  updated_at: string;
  farmer_code: string;
  farmer_name: string;
}

function isInvalidTextRepresentation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '22P02';
}

export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { plotId } = await params;

  try {
    const result = await query<PlotWithFarmerRow>(
      `SELECT
         p.id,
         p.farmer_id,
         p.label,
         ST_AsGeoJSON(p.polygon) AS polygon_geojson,
         p.area_hectares,
         p.created_at,
         p.updated_at,
         f.code AS farmer_code,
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
      plot: {
        id: row.id,
        farmerId: row.farmer_id,
        label: row.label,
        polygon: JSON.parse(row.polygon_geojson),
        areaHectares: row.area_hectares !== null ? Number(row.area_hectares) : null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        farmer: {
          id: row.farmer_id,
          code: row.farmer_code,
          name: row.farmer_name,
        },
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
