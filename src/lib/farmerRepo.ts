import { query } from './db';
import { parseGeoJSONPolygon, polygonToWKT } from './geo';
import { PlotFarmerMismatchError } from './types';
import type {
  Farmer,
  Plot,
  NewFarmerInput,
  UpdateFarmerInput,
  NewPlotInput,
  UpdatePlotInput,
} from './types';

interface FarmerRow {
  id: string;
  farmer_code: string;
  name: string;
  phone: string | null;
  village: string | null;
  created_at: string;
  updated_at: string;
}

interface PlotRow {
  id: string;
  farmer_id: string;
  plot_code: string;
  geojson: string;
  area_ha: string;
  created_at: string;
  updated_at: string;
}

export class FarmerNotFoundError extends Error {
  constructor(id: string) {
    super(`Farmer ${id} not found`);
    this.name = 'FarmerNotFoundError';
  }
}

export class PlotNotFoundError extends Error {
  constructor(id: string) {
    super(`Plot ${id} not found`);
    this.name = 'PlotNotFoundError';
  }
}

export class DuplicateFarmerCodeError extends Error {
  constructor(farmerCode: string) {
    super(`Farmer code ${farmerCode} is already registered`);
    this.name = 'DuplicateFarmerCodeError';
  }
}

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';

function hasPgErrorCode(err: unknown, code: string): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && (err as { code: unknown }).code === code;
}

function mapFarmerRow(row: FarmerRow, plots: Plot[] = []): Farmer {
  return {
    id: row.id,
    code: row.farmer_code,
    name: row.name,
    phone: row.phone,
    village: row.village,
    plots,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPlotRow(row: PlotRow): Plot {
  return {
    id: row.id,
    farmerId: row.farmer_id,
    plotCode: row.plot_code,
    geojson: parseGeoJSONPolygon(row.geojson),
    areaHa: Number(row.area_ha),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const PLOT_SELECT = `SELECT id, farmer_id, plot_code, ST_AsGeoJSON(geom) AS geojson, area_ha, created_at, updated_at FROM plots`;

export async function searchFarmers(term: string, limit = 10): Promise<Farmer[]> {
  const trimmed = term.trim();
  if (trimmed.length === 0) return [];
  const result = await query<FarmerRow>(
    `SELECT id, farmer_code, name, phone, village, created_at, updated_at
     FROM farmers
     WHERE farmer_code ILIKE $1 OR name ILIKE $1
     ORDER BY farmer_code
     LIMIT $2`,
    [`%${trimmed}%`, limit],
  );
  return withPlots(result.rows);
}

export async function listFarmers(): Promise<Farmer[]> {
  const result = await query<FarmerRow>(
    `SELECT id, farmer_code, name, phone, village, created_at, updated_at FROM farmers ORDER BY farmer_code`,
  );
  return withPlots(result.rows);
}

/**
 * Maps farmer rows with their plots loaded in one query. The weigh screen
 * picks a plot straight from a search result, so a farmer returned without
 * plots looks like one with none registered.
 */
async function withPlots(rows: FarmerRow[]): Promise<Farmer[]> {
  if (rows.length === 0) return [];
  const plotsResult = await query<PlotRow>(
    `${PLOT_SELECT} WHERE farmer_id = ANY($1::uuid[]) ORDER BY plot_code`,
    [rows.map((row) => row.id)],
  );
  const byFarmer = new Map<string, Plot[]>();
  for (const plotRow of plotsResult.rows) {
    const list = byFarmer.get(plotRow.farmer_id) ?? [];
    list.push(mapPlotRow(plotRow));
    byFarmer.set(plotRow.farmer_id, list);
  }
  return rows.map((row) => mapFarmerRow(row, byFarmer.get(row.id) ?? []));
}

export async function getFarmerById(id: string): Promise<Farmer | null> {
  const farmerResult = await query<FarmerRow>(
    `SELECT id, farmer_code, name, phone, village, created_at, updated_at FROM farmers WHERE id = $1`,
    [id],
  );
  const farmerRow = farmerResult.rows[0];
  if (!farmerRow) return null;

  const plotsResult = await query<PlotRow>(`${PLOT_SELECT} WHERE farmer_id = $1 ORDER BY plot_code`, [id]);

  return mapFarmerRow(farmerRow, plotsResult.rows.map(mapPlotRow));
}

export async function createFarmer(input: NewFarmerInput): Promise<Farmer> {
  try {
    const result = await query<FarmerRow>(
      `INSERT INTO farmers (farmer_code, name, phone, village)
       VALUES ($1, $2, $3, $4)
       RETURNING id, farmer_code, name, phone, village, created_at, updated_at`,
      [input.farmerCode, input.name, input.phone ?? null, input.village ?? null],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Farmer insert did not return a row');
    return mapFarmerRow(row);
  } catch (err) {
    if (hasPgErrorCode(err, UNIQUE_VIOLATION)) throw new DuplicateFarmerCodeError(input.farmerCode);
    throw err;
  }
}

export async function updateFarmer(id: string, input: UpdateFarmerInput): Promise<Farmer> {
  // COALESCE means an explicit null in input.phone cannot clear a stored phone number,
  // it is only distinguishable from "field not supplied" by omitting the key entirely upstream.
  const result = await query<FarmerRow>(
    `UPDATE farmers
     SET name = COALESCE($2, name),
         phone = COALESCE($3, phone),
         village = COALESCE($4, village),
         updated_at = now()
     WHERE id = $1
     RETURNING id, farmer_code, name, phone, village, created_at, updated_at`,
    [id, input.name ?? null, input.phone ?? null, input.village ?? null],
  );
  const row = result.rows[0];
  if (!row) throw new FarmerNotFoundError(id);
  return mapFarmerRow(row);
}

export async function listPlotsForFarmer(farmerId: string): Promise<Plot[]> {
  const result = await query<PlotRow>(`${PLOT_SELECT} WHERE farmer_id = $1 ORDER BY plot_code`, [farmerId]);
  return result.rows.map(mapPlotRow);
}

export async function getPlotById(id: string): Promise<Plot | null> {
  const result = await query<PlotRow>(`${PLOT_SELECT} WHERE id = $1`, [id]);
  const row = result.rows[0];
  return row ? mapPlotRow(row) : null;
}

export async function createPlot(input: NewPlotInput): Promise<Plot> {
  const normalized = parseGeoJSONPolygon(input.geojson);
  const wkt = polygonToWKT(normalized);

  try {
    const result = await query<PlotRow>(
      `INSERT INTO plots (farmer_id, plot_code, geom)
       VALUES ($1, $2, ST_SetSRID(ST_GeomFromText($3), 4326))
       RETURNING id, farmer_id, plot_code, ST_AsGeoJSON(geom) AS geojson, area_ha, created_at, updated_at`,
      [input.farmerId, input.plotCode, wkt],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Plot insert did not return a row');
    return mapPlotRow(row);
  } catch (err) {
    if (hasPgErrorCode(err, FOREIGN_KEY_VIOLATION)) throw new FarmerNotFoundError(input.farmerId);
    throw err;
  }
}

export async function updatePlot(id: string, input: UpdatePlotInput): Promise<Plot> {
  const normalized = input.geojson ? parseGeoJSONPolygon(input.geojson) : null;
  const wkt = normalized ? polygonToWKT(normalized) : null;

  const result = await query<PlotRow>(
    `UPDATE plots
     SET plot_code = COALESCE($2, plot_code),
         geom = COALESCE(ST_SetSRID(ST_GeomFromText($3), 4326), geom),
         updated_at = now()
     WHERE id = $1
     RETURNING id, farmer_id, plot_code, ST_AsGeoJSON(geom) AS geojson, area_ha, created_at, updated_at`,
    [id, input.plotCode ?? null, wkt],
  );
  const row = result.rows[0];
  if (!row) throw new PlotNotFoundError(id);
  return mapPlotRow(row);
}

export async function assertPlotBelongsToFarmer(plotId: string, farmerId: string): Promise<Plot> {
  const plot = await getPlotById(plotId);
  if (!plot) throw new PlotNotFoundError(plotId);
  if (plot.farmerId !== farmerId) throw new PlotFarmerMismatchError(plotId, farmerId);
  return plot;
}
