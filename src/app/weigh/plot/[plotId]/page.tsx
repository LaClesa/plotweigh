'use client';

import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import PlotMap from '@/components/PlotMap';

interface PlotDetail {
  id: string;
  name: string;
  areaHectares: number | null;
  polygon: { type: 'Polygon'; coordinates: number[][][] };
  farmer: { id: string; name: string; code: string };
}

const pageStyle: CSSProperties = {
  minHeight: '100vh',
  backgroundColor: '#F5F3EE',
  color: '#1C1B19',
  fontFamily: 'IBM Plex Sans, sans-serif',
  padding: '32px 24px',
  maxWidth: '720px',
  margin: '0 auto',
};

const titleStyle: CSSProperties = {
  fontSize: '28px',
  fontWeight: 600,
  margin: '0 0 4px',
};

const subtitleStyle: CSSProperties = {
  fontSize: '14px',
  color: '#6B6456',
  margin: '0 0 24px',
};

const summaryStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '24px',
  backgroundColor: '#FFFFFF',
  border: '1px solid #C9C2B4',
  borderRadius: '2px',
  padding: '16px 20px',
  marginBottom: '16px',
};

const summaryLabelStyle: CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 600,
  color: '#6B6456',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};

const summaryValueStyle: CSSProperties = {
  display: 'block',
  fontFamily: 'IBM Plex Mono, monospace',
  fontSize: '16px',
  marginTop: '2px',
};

const errorTextStyle: CSSProperties = {
  color: '#8A3B12',
  fontSize: '13px',
  marginTop: '12px',
};

const linkStyle: CSSProperties = {
  color: '#8A3B12',
  textDecoration: 'underline',
};

const actionsRowStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '12px',
  marginTop: '20px',
};

const primaryButtonStyle: CSSProperties = {
  fontFamily: 'IBM Plex Sans, sans-serif',
  fontSize: '15px',
  fontWeight: 600,
  padding: '12px 24px',
  border: '1px solid #8A3B12',
  borderRadius: '2px',
  backgroundColor: '#8A3B12',
  color: '#FFFFFF',
  cursor: 'pointer',
};

const disabledPrimaryButtonStyle: CSSProperties = {
  ...primaryButtonStyle,
  opacity: 0.5,
  cursor: 'not-allowed',
};

const secondaryButtonStyle: CSSProperties = {
  fontFamily: 'IBM Plex Sans, sans-serif',
  fontSize: '15px',
  padding: '12px 24px',
  border: '1px solid #C9C2B4',
  borderRadius: '2px',
  backgroundColor: '#FFFFFF',
  color: '#1C1B19',
  cursor: 'pointer',
};

export default function PlotCheckPage() {
  const params = useParams<{ plotId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  const plotId = params.plotId;
  const farmerId = searchParams.get('farmerId') ?? '';
  const farmerName = searchParams.get('farmerName') ?? '';
  const farmerCode = searchParams.get('farmerCode') ?? '';
  const plotNameParam = searchParams.get('plotName') ?? '';
  const weightKg = searchParams.get('weightKg') ?? '';
  const buyerName = searchParams.get('buyerName') ?? '';

  const [plot, setPlot] = useState<PlotDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    setPlot(null);

    fetch(`/api/plots/${plotId}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(res.status === 404 ? 'Plot not found.' : 'Could not load the plot map.');
        }
        return res.json() as Promise<PlotDetail>;
      })
      .then((data) => {
        if (!cancelled) setPlot(data);
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [plotId]);

  async function handleConfirm() {
    if (!farmerId || !weightKg || !buyerName) {
      setSubmitError('Missing weighing details. Go back and re-enter them.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          farmerId,
          plotId,
          weightKg: Number(weightKg),
          buyer: buyerName,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? 'Could not save the ticket.');
      }
      router.push('/tickets');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not save the ticket.');
      setSubmitting(false);
    }
  }

  function handleBack() {
    router.back();
  }

  return (
    <main style={pageStyle}>
      <h1 style={titleStyle}>Confirm plot</h1>
      <p style={subtitleStyle}>Check this is the right plot before saving the ticket.</p>

      {!farmerId && (
        <p style={errorTextStyle}>
          No weighing details found for this session.{' '}
          <Link href="/weigh" style={linkStyle}>
            Start a new weighing
          </Link>
          .
        </p>
      )}

      <div style={summaryStyle}>
        <div>
          <span style={summaryLabelStyle}>Farmer</span>
          <span style={summaryValueStyle}>
            {farmerName || '\u2014'} {farmerCode && `(${farmerCode})`}
          </span>
        </div>
        <div>
          <span style={summaryLabelStyle}>Weight</span>
          <span style={summaryValueStyle}>{weightKg ? `${weightKg} kg` : '\u2014'}</span>
        </div>
        <div>
          <span style={summaryLabelStyle}>Buyer</span>
          <span style={summaryValueStyle}>{buyerName || '\u2014'}</span>
        </div>
      </div>

      {loadError && <p style={errorTextStyle}>{loadError}</p>}
      {!loadError && !plot && <p style={subtitleStyle}>Loading plot map...</p>}

      {plot && (
        <PlotMap
          polygon={plot.polygon}
          farmerName={plot.farmer.name}
          plotName={plot.name || plotNameParam}
        />
      )}

      {submitError && <p style={errorTextStyle}>{submitError}</p>}

      <div style={actionsRowStyle}>
        <button type="button" onClick={handleBack} style={secondaryButtonStyle} disabled={submitting}>
          Back
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          style={submitting || !plot ? disabledPrimaryButtonStyle : primaryButtonStyle}
          disabled={submitting || !plot}
        >
          {submitting ? 'Saving...' : 'Confirm weighing'}
        </button>
      </div>
    </main>
  );
}
