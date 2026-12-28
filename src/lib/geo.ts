import type { GeoJSONPolygon } from './types';

export class InvalidPolygonError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidPolygonError';
  }
}

type Position = [number, number];

function safeJSONParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    throw new InvalidPolygonError('Polygon input is not valid JSON');
  }
}

function validateAndCloseRing(positions: unknown[]): number[][] {
  if (!Array.isArray(positions) || positions.length < 3) {
    throw new InvalidPolygonError('Polygon ring must have at least 3 distinct positions');
  }

  const ring: Position[] = positions.map((pos, i) => {
    if (!Array.isArray(pos) || pos.length < 2) {
      throw new InvalidPolygonError(`Position ${i} must be an [lng, lat] pair`);
    }
    const [lng, lat] = pos;
    if (typeof lng !== 'number' || typeof lat !== 'number' || !Number.isFinite(lng) || !Number.isFinite(lat)) {
      throw new InvalidPolygonError(`Position ${i} has non-finite coordinates`);
    }
    if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
      throw new InvalidPolygonError(`Position ${i} is out of range: [${lng}, ${lat}]`);
    }
    return [lng, lat];
  });

  const first = ring[0];
  const last = ring[ring.length - 1];
  if (!first || !last) {
    throw new InvalidPolygonError('Polygon ring must have at least 3 distinct positions');
  }
  const [firstLng, firstLat] = first;
  const [lastLng, lastLat] = last;
  const isClosed = firstLng === lastLng && firstLat === lastLat;
  // Draw tools (and some buyers' GPS apps) often omit the closing vertex;
  // close it here rather than rejecting an otherwise valid field boundary.
  const closedRing = isClosed ? ring : [...ring, [firstLng, firstLat] as Position];

  if (closedRing.length < 4) {
    throw new InvalidPolygonError('Closed polygon ring must have at least 4 positions');
  }

  return closedRing;
}

export function parseGeoJSONPolygon(input: unknown): GeoJSONPolygon {
  const raw = typeof input === 'string' ? safeJSONParse(input) : input;

  if (!raw || typeof raw !== 'object') {
    throw new InvalidPolygonError('Polygon input must be a GeoJSON object or JSON string');
  }

  const obj = raw as Record<string, unknown>;

  if (obj.type !== 'Polygon') {
    throw new InvalidPolygonError(`Expected GeoJSON type "Polygon", got "${String(obj.type)}"`);
  }

  if (!Array.isArray(obj.coordinates) || obj.coordinates.length === 0) {
    throw new InvalidPolygonError('Polygon coordinates must be a non-empty array of rings');
  }

  const outerRing = obj.coordinates[0];
  if (!Array.isArray(outerRing)) {
    throw new InvalidPolygonError('Polygon exterior ring must be an array of positions');
  }

  const ring = validateAndCloseRing(outerRing);
  return { type: 'Polygon', coordinates: [ring] };
}

export function polygonToWKT(polygon: GeoJSONPolygon): string {
  const ring = polygon.coordinates[0] as Position[] | undefined;
  if (!ring) {
    throw new InvalidPolygonError('Polygon has no exterior ring');
  }
  const points = ring.map(([lng, lat]) => `${lng} ${lat}`).join(', ');
  return `POLYGON((${points}))`;
}

// Matches only a single-ring POLYGON(( ... )). A polygon with holes looks
// like POLYGON((outer),(inner)) and will not match this pattern; that is
// intentional, since smallholder plots are a single exterior ring and we
// want unsupported shapes to fail loudly rather than silently drop the hole.
const WKT_POLYGON_RE = /^\s*POLYGON\s*\(\s*\(([^()]*)\)\s*\)\s*$/i;

export function wktToGeoJSONPolygon(wkt: string): GeoJSONPolygon {
  const match = WKT_POLYGON_RE.exec(wkt);
  if (!match) {
    throw new InvalidPolygonError(`Not a single-ring WKT polygon: ${wkt}`);
  }

  const ringText = match[1];
  if (ringText === undefined) {
    throw new InvalidPolygonError(`Not a single-ring WKT polygon: ${wkt}`);
  }

  const positions = ringText.split(',').map((pair) => {
    const parts = pair.trim().split(/\s+/).map(Number);
    if (parts.length !== 2 || parts.some((n) => Number.isNaN(n))) {
      throw new InvalidPolygonError(`Invalid coordinate pair in WKT: "${pair.trim()}"`);
    }
    return parts as Position;
  });

  return { type: 'Polygon', coordinates: [validateAndCloseRing(positions)] };
}

const METERS_PER_DEGREE_LAT = 110574;
const METERS_PER_DEGREE_LNG_AT_EQUATOR = 111320;

// Equirectangular approximation projected at the ring's mean latitude. Good
// to well under 1% error for plot-sized polygons (a few hectares); not
// suitable for anything spanning more than a few km.
export function polygonAreaHectares(polygon: GeoJSONPolygon): number {
  const ring = polygon.coordinates[0] as Position[] | undefined;
  if (!ring) {
    throw new InvalidPolygonError('Polygon has no exterior ring');
  }
  const refLat = ring.reduce((sum, [, lat]) => sum + lat, 0) / ring.length;
  const refLatRad = (refLat * Math.PI) / 180;
  const metersPerDegreeLng = METERS_PER_DEGREE_LNG_AT_EQUATOR * Math.cos(refLatRad);

  const projected: Position[] = ring.map(([lng, lat]) => [lng * metersPerDegreeLng, lat * METERS_PER_DEGREE_LAT]);

  let twiceArea = 0;
  for (let i = 0; i < projected.length - 1; i++) {
    const p1 = projected[i];
    const p2 = projected[i + 1];
    if (!p1 || !p2) break;
    const [x1, y1] = p1;
    const [x2, y2] = p2;
    twiceArea += x1 * y2 - x2 * y1;
  }

  const squareMeters = Math.abs(twiceArea) / 2;
  return squareMeters / 10000;
}

// Average of the distinct vertices, not the true area centroid. Fine for
// placing a marker inside a roughly convex field plot; would be biased for
// very irregular or concave shapes.
export function polygonCentroid(polygon: GeoJSONPolygon): Position {
  const ring = polygon.coordinates[0] as Position[] | undefined;
  if (!ring) {
    throw new InvalidPolygonError('Polygon has no exterior ring');
  }
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (!first || !last) {
    throw new InvalidPolygonError('Polygon ring must have at least 3 distinct positions');
  }
  const [firstLng, firstLat] = first;
  const [lastLng, lastLat] = last;
  const isClosed = firstLng === lastLng && firstLat === lastLat;
  const vertices = isClosed ? ring.slice(0, -1) : ring;

  const [sumLng, sumLat] = vertices.reduce<Position>(
    (acc, [lng, lat]) => [acc[0] + lng, acc[1] + lat],
    [0, 0],
  );

  return [sumLng / vertices.length, sumLat / vertices.length];
}
