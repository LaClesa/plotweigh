'use client';

import { useEffect, useRef } from 'react';
import { MapPin } from 'lucide-react';
import type { Map as LeafletMap, Polygon as LeafletPolygon, Marker as LeafletMarker } from 'leaflet';

interface PlotMapProps {
  polygon: GeoJSON.Polygon;
  farmerName: string;
  plotName?: string | null;
  className?: string;
}

// GeoJSON positions are always [lng, lat, ...], but the project's
// noUncheckedIndexedAccess setting still types raw index access as possibly
// undefined, so each coordinate is narrowed explicitly before use.
function toLngLat(point: number[]): [number, number] {
  const lng = point[0];
  const lat = point[1];
  if (lng === undefined || lat === undefined) {
    throw new Error('Invalid GeoJSON position: expected [lng, lat]');
  }
  return [lng, lat];
}

function ringToLatLngs(ring: number[][]): [number, number][] {
  return ring.map((point): [number, number] => {
    const [lng, lat] = toLngLat(point);
    return [lat, lng];
  });
}

function centroidOf(ring: number[][]): [number, number] {
  // GeoJSON rings repeat the first point as the last point; drop it so the
  // closing vertex isn't double-weighted in the average.
  const points = ring.slice(0, -1);
  let latSum = 0;
  let lngSum = 0;
  for (const point of points) {
    const [lng, lat] = toLngLat(point);
    latSum += lat;
    lngSum += lng;
  }
  return [latSum / points.length, lngSum / points.length];
}

export default function PlotMap({ polygon, farmerName, plotName, className }: PlotMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layersRef = useRef<{ polygon: LeafletPolygon; marker: LeafletMarker } | null>(null);

  useEffect(() => {
    let cancelled = false;

    // Leaflet touches `window` on module load, so it must be imported
    // dynamically inside an effect rather than at module scope (breaks SSR).
    import('leaflet').then((leafletModule) => {
      if (cancelled || !containerRef.current) return;
      const L = leafletModule.default;

      if (!mapRef.current) {
        mapRef.current = L.map(containerRef.current, {
          zoomControl: true,
          attributionControl: true,
        });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors',
        }).addTo(mapRef.current);
      }
      const map = mapRef.current;

      if (layersRef.current) {
        layersRef.current.polygon.remove();
        layersRef.current.marker.remove();
        layersRef.current = null;
      }

      const outerRing = polygon.coordinates[0];
      if (!outerRing || outerRing.length < 3) return;

      const latLngs = ringToLatLngs(outerRing);
      const leafletPolygon = L.polygon(latLngs, {
        color: 'var(--accent)',
        weight: 2,
        fillColor: 'var(--accent)',
        fillOpacity: 0.15,
      }).addTo(map);

      const [centerLat, centerLng] = centroidOf(outerRing);
      const marker = L.marker([centerLat, centerLng], {
        icon: L.divIcon({
          className: 'plot-map-marker',
          html: '<div style="width:16px;height:16px;background:var(--accent);border:2px solid var(--on-accent);border-radius:50%;box-shadow:var(--elevation);"></div>',
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        }),
      }).addTo(map);
      marker.bindPopup(plotName ? `${farmerName} \u2014 ${plotName}` : farmerName);

      layersRef.current = { polygon: leafletPolygon, marker };
      map.fitBounds(leafletPolygon.getBounds(), { padding: [24, 24] });
    });

    return () => {
      cancelled = true;
    };
  }, [polygon, farmerName, plotName]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  return (
    <div className={className} style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div
        className="panel"
        style={{
          position: 'absolute',
          top: 'var(--space-2)',
          left: 'var(--space-2)',
          zIndex: 1000,
          padding: 'var(--space-1) var(--space-2)',
          maxWidth: 260,
        }}
      >
        <p className="kicker" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <MapPin className="icon" aria-hidden="true" />
          Plot
        </p>
        <p style={{ fontSize: 'var(--text-md)', fontWeight: 600, margin: 0 }}>{plotName ?? '\u2014'}</p>
        <p className="text-muted" style={{ fontSize: 'var(--text-xs)', margin: 0 }}>
          {farmerName}
        </p>
      </div>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          minHeight: 320,
          background: 'var(--background)',
          borderRadius: 'var(--radius)',
        }}
      />
    </div>
  );
}
