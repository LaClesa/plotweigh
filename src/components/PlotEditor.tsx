'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type {
  Map as LeafletMap,
  Polygon as LeafletPolygon,
  Marker as LeafletMarker,
  LeafletMouseEvent,
} from 'leaflet';

export interface EditablePolygon {
  type: 'Polygon';
  coordinates: number[][][];
}

interface PlotEditorProps {
  initialPolygon?: EditablePolygon | null;
  onChange: (polygon: EditablePolygon | null) => void;
  className?: string;
}

const DEFAULT_CENTER: [number, number] = [4.2105, 101.9758];
const DEFAULT_ZOOM = 14;

// GeoJSON stores [lng, lat]; Leaflet uses [lat, lng]. Also GeoJSON rings must close
// (first point repeated last), which Leaflet's own LatLng arrays never include.
function ringFromLatLngs(points: [number, number][]): number[][] {
  const ring = points.map(([lat, lng]) => [lng, lat]);
  const first = ring[0];
  if (first) ring.push(first);
  return ring;
}

function latLngsFromPolygon(polygon: EditablePolygon): [number, number][] {
  const ring = polygon.coordinates[0] ?? [];
  const points = ring.slice(0, -1);
  return points.map(([lng, lat]) => [lat, lng] as [number, number]);
}

const toolbarStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '8px',
  padding: '8px 0',
};

const buttonStyle: CSSProperties = {
  fontFamily: 'IBM Plex Sans, sans-serif',
  fontSize: '13px',
  padding: '6px 12px',
  border: '1px solid #C9C2B4',
  borderRadius: '2px',
  backgroundColor: '#FFFFFF',
  color: '#1C1B19',
  cursor: 'pointer',
};

const activeButtonStyle: CSSProperties = {
  ...buttonStyle,
  backgroundColor: '#8A3B12',
  color: '#FFFFFF',
  borderColor: '#8A3B12',
};

const disabledButtonStyle: CSSProperties = {
  ...buttonStyle,
  opacity: 0.5,
  cursor: 'not-allowed',
};

const statusStyle: CSSProperties = {
  fontFamily: 'IBM Plex Mono, monospace',
  fontSize: '12px',
  color: '#6B6456',
  marginLeft: 'auto',
};

const mapContainerStyle: CSSProperties = {
  height: '420px',
  width: '100%',
  border: '1px solid #C9C2B4',
  borderRadius: '2px',
};

export default function PlotEditor({ initialPolygon, onChange, className }: PlotEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);
  const polygonLayerRef = useRef<LeafletPolygon | null>(null);
  const markersRef = useRef<LeafletMarker[]>([]);
  const pointsRef = useRef<[number, number][]>(
    initialPolygon ? latLngsFromPolygon(initialPolygon) : []
  );

  const [addMode, setAddMode] = useState(!initialPolygon);
  const [pointCount, setPointCount] = useState(pointsRef.current.length);

  // Read via refs inside Leaflet event handlers that are bound once at mount,
  // so they always see the latest prop/state instead of a stale closure.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const addModeRef = useRef(addMode);
  useEffect(() => {
    addModeRef.current = addMode;
  }, [addMode]);

  const emitChange = useCallback(() => {
    const points = pointsRef.current;
    if (points.length < 3) {
      onChangeRef.current(null);
      return;
    }
    onChangeRef.current({ type: 'Polygon', coordinates: [ringFromLatLngs(points)] });
  }, []);

  const redraw = useCallback(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];
    if (polygonLayerRef.current) {
      polygonLayerRef.current.remove();
      polygonLayerRef.current = null;
    }

    const points = pointsRef.current;
    if (points.length > 0) {
      polygonLayerRef.current = L.polygon(points, {
        color: '#8A3B12',
        weight: 2,
        fillColor: '#8A3B12',
        fillOpacity: 0.15,
      }).addTo(map);
    }

    points.forEach((latLng, index) => {
      const marker = L.marker(latLng, {
        draggable: true,
        icon: L.divIcon({
          className: 'plot-editor-vertex',
          html: '<div style="width:10px;height:10px;background:#8A3B12;border:2px solid #FFFFFF;border-radius:50%;"></div>',
          iconSize: [10, 10],
          iconAnchor: [5, 5],
        }),
      }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        pointsRef.current[index] = [pos.lat, pos.lng];
        redrawRef.current();
        emitChange();
      });
      markersRef.current.push(marker);
    });

    setPointCount(points.length);
  }, [emitChange]);

  // redraw() is re-created when emitChange changes (never, in practice) but marker
  // dragend handlers are bound at redraw time, so route through a ref to avoid
  // capturing a stale version of redraw itself.
  const redrawRef = useRef(redraw);
  useEffect(() => {
    redrawRef.current = redraw;
  }, [redraw]);

  const handleUndo = useCallback(() => {
    if (pointsRef.current.length === 0) return;
    pointsRef.current = pointsRef.current.slice(0, -1);
    redraw();
    emitChange();
  }, [redraw, emitChange]);

  const handleClear = useCallback(() => {
    pointsRef.current = [];
    redraw();
    emitChange();
  }, [redraw, emitChange]);

  useEffect(() => {
    let cancelled = false;

    import('leaflet').then((leafletModule) => {
      if (cancelled || !containerRef.current || mapRef.current) return;
      const L = leafletModule.default;
      leafletRef.current = L;

      const center = pointsRef.current[0] ?? DEFAULT_CENTER;
      const map = L.map(containerRef.current).setView(center, DEFAULT_ZOOM);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      map.on('click', (e: LeafletMouseEvent) => {
        if (!addModeRef.current) return;
        pointsRef.current = [...pointsRef.current, [e.latlng.lat, e.latlng.lng]];
        redrawRef.current();
        emitChange();
      });

      mapRef.current = map;
      redrawRef.current();
    });

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // Mount once: the map instance and its click handler must not be re-created
    // on every render, since that would drop drawn vertices.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Only hydrate from a freshly-loaded polygon if nothing has been drawn yet,
    // so an async parent fetch doesn't clobber in-progress edits.
    if (!mapRef.current || !leafletRef.current) return;
    if (pointsRef.current.length > 0) return;
    if (!initialPolygon) return;

    pointsRef.current = latLngsFromPolygon(initialPolygon);
    setAddMode(false);
    redraw();
    const first = pointsRef.current[0];
    if (first) mapRef.current.setView(first, DEFAULT_ZOOM);
  }, [initialPolygon, redraw]);

  return (
    <div className={className} style={{ fontFamily: 'IBM Plex Sans, sans-serif' }}>
      <div style={toolbarStyle}>
        <button
          type="button"
          onClick={() => setAddMode((v) => !v)}
          style={addMode ? activeButtonStyle : buttonStyle}
        >
          {addMode ? 'Click map to add points' : 'Add point'}
        </button>
        <button
          type="button"
          onClick={handleUndo}
          disabled={pointCount === 0}
          style={pointCount === 0 ? disabledButtonStyle : buttonStyle}
        >
          Undo last point
        </button>
        <button
          type="button"
          onClick={handleClear}
          disabled={pointCount === 0}
          style={pointCount === 0 ? disabledButtonStyle : buttonStyle}
        >
          Clear
        </button>
        <span style={statusStyle}>
          {pointCount} point{pointCount === 1 ? '' : 's'}
          {pointCount > 0 && pointCount < 3 ? ' \u2014 need at least 3 to save' : ''}
        </span>
      </div>
      <div ref={containerRef} style={mapContainerStyle} />
    </div>
  );
}
