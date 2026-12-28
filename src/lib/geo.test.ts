import { describe, it, expect } from 'vitest';
import {
  parseGeoJSONPolygon,
  polygonToWKT,
  wktToGeoJSONPolygon,
  polygonAreaHectares,
  polygonCentroid,
  InvalidPolygonError,
} from './geo';

// Roughly 300m x 300m square near the equator (~9 hectares).
const SQUARE_300M = {
  type: 'Polygon' as const,
  coordinates: [[
    [0, 0],
    [0, 0.0027],
    [0.0027, 0.0027],
    [0.0027, 0],
    [0, 0],
  ]],
};

describe('parseGeoJSONPolygon', () => {
  it('parses a valid closed polygon from an object', () => {
    const result = parseGeoJSONPolygon(SQUARE_300M);
    expect(result.type).toBe('Polygon');
    expect(result.coordinates[0]).toHaveLength(5);
  });

  it('parses a valid polygon from a JSON string', () => {
    const result = parseGeoJSONPolygon(JSON.stringify(SQUARE_300M));
    expect(result.coordinates[0]![0]).toEqual([0, 0]);
  });

  it('auto-closes a ring left open by draw tools', () => {
    const open = {
      type: 'Polygon',
      coordinates: [[[0, 0], [0, 1], [1, 1], [1, 0]]],
    };
    const result = parseGeoJSONPolygon(open);
    expect(result.coordinates[0]).toHaveLength(5);
    expect(result.coordinates[0]![4]).toEqual([0, 0]);
  });

  it('rejects malformed JSON strings', () => {
    expect(() => parseGeoJSONPolygon('{not json')).toThrow(InvalidPolygonError);
  });

  it('rejects non-Polygon GeoJSON types', () => {
    expect(() => parseGeoJSONPolygon({ type: 'Point', coordinates: [0, 0] })).toThrow(
      InvalidPolygonError,
    );
  });

  it('rejects a ring with fewer than 3 positions', () => {
    expect(() =>
      parseGeoJSONPolygon({ type: 'Polygon', coordinates: [[[0, 0], [1, 1]]] }),
    ).toThrow(InvalidPolygonError);
  });

  it('rejects positions with out-of-range latitude', () => {
    expect(() =>
      parseGeoJSONPolygon({
        type: 'Polygon',
        coordinates: [[[0, 0], [0, 95], [1, 1], [0, 0]]],
      }),
    ).toThrow(InvalidPolygonError);
  });

  it('rejects positions with out-of-range longitude', () => {
    expect(() =>
      parseGeoJSONPolygon({
        type: 'Polygon',
        coordinates: [[[0, 0], [0, 1], [200, 1], [0, 0]]],
      }),
    ).toThrow(InvalidPolygonError);
  });

  it('rejects positions with non-finite coordinates', () => {
    expect(() =>
      parseGeoJSONPolygon({
        type: 'Polygon',
        coordinates: [[[0, 0], [0, NaN], [1, 1], [0, 0]]],
      }),
    ).toThrow(InvalidPolygonError);
  });

  it('rejects coordinates that are not an array of rings', () => {
    expect(() => parseGeoJSONPolygon({ type: 'Polygon', coordinates: 'nope' })).toThrow(
      InvalidPolygonError,
    );
  });

  it('rejects null and non-object input', () => {
    expect(() => parseGeoJSONPolygon(null)).toThrow(InvalidPolygonError);
    expect(() => parseGeoJSONPolygon(42)).toThrow(InvalidPolygonError);
  });
});

describe('WKT conversion', () => {
  it('round-trips a polygon through WKT', () => {
    const wkt = polygonToWKT(SQUARE_300M);
    expect(wkt).toBe('POLYGON((0 0, 0 0.0027, 0.0027 0.0027, 0.0027 0, 0 0))');
    const parsed = wktToGeoJSONPolygon(wkt);
    expect(parsed).toEqual(SQUARE_300M);
  });

  it('rejects WKT with a hole (multi-ring)', () => {
    expect(() =>
      wktToGeoJSONPolygon('POLYGON((0 0, 0 10, 10 10, 10 0, 0 0),(2 2, 2 4, 4 4, 4 2, 2 2))'),
    ).toThrow(InvalidPolygonError);
  });

  it('rejects malformed WKT', () => {
    expect(() => wktToGeoJSONPolygon('NOT A POLYGON')).toThrow(InvalidPolygonError);
  });

  it('rejects WKT with a non-numeric coordinate', () => {
    expect(() => wktToGeoJSONPolygon('POLYGON((0 0, 0 x, 1 1, 0 0))')).toThrow(
      InvalidPolygonError,
    );
  });
});

describe('polygonAreaHectares', () => {
  it('computes a plausible area for a small square plot', () => {
    const area = polygonAreaHectares(SQUARE_300M);
    expect(area).toBeGreaterThan(5);
    expect(area).toBeLessThan(12);
  });

  it('returns 0 for a degenerate ring collapsed to a line', () => {
    const degenerate = {
      type: 'Polygon' as const,
      coordinates: [[[0, 0], [0, 1], [0, 2], [0, 0]]],
    };
    expect(polygonAreaHectares(degenerate)).toBeCloseTo(0, 6);
  });
});

describe('polygonCentroid', () => {
  it('returns the average vertex position for a square, ignoring the closing duplicate', () => {
    const [lng, lat] = polygonCentroid(SQUARE_300M);
    expect(lng).toBeCloseTo(0.00135, 5);
    expect(lat).toBeCloseTo(0.00135, 5);
  });
});
