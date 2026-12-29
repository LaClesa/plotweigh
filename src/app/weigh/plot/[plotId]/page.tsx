'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { MapPin, AlertTriangle, ArrowLeft, Check } from 'lucide-react';
import PlotMap from '@/components/PlotMap';

interface PlotDetail {
  id: string;
  name: string;
  areaHectares: number | null;
  polygon: { type: 'Polygon'; coordinates: number[][][] };
  farmer: { id: string; name: string; code: string };
}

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
          buyerName,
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
    <div className="container-narrow stack-loose">
      <div className="stack-tight">
        <p className="kicker">Plot check</p>
        <h1 className="page-title">Confirm plot</h1>
        <p className="page-lede">Check this is the right plot before saving the ticket.</p>
      </div>

      {!farmerId && (
        <p className="form-error">
          <AlertTriangle className="icon" aria-hidden="true" />
          No weighing details found for this session. <Link href="/weigh">Start a new weighing</Link>.
        </p>
      )}

      <div className="card">
        <div className="summary-grid">
          <div>
            <span className="figure-label">Farmer</span>
            <span className="summary-value">{farmerName || '\u2014'}</span>
            {farmerCode && <span className="mono summary-code">{farmerCode}</span>}
          </div>
          <div>
            <span className="figure-label">Weight</span>
            <span className="figure">
              {weightKg || '\u2014'}
              <span className="figure-unit">kg</span>
            </span>
          </div>
          <div>
            <span className="figure-label">Buyer</span>
            <span className="summary-value">{buyerName || '\u2014'}</span>
          </div>
        </div>
      </div>

      <div className="card">
        {loadError && (
          <p className="form-error">
            <AlertTriangle className="icon" aria-hidden="true" />
            {loadError}
          </p>
        )}
        {!loadError && !plot && (
          <p className="page-lede">
            <MapPin className="icon" aria-hidden="true" /> Loading plot map...
          </p>
        )}
        {plot && (
          <PlotMap polygon={plot.polygon} farmerName={plot.farmer.name} plotName={plot.name || plotNameParam} />
        )}
      </div>

      {submitError && (
        <p className="form-error">
          <AlertTriangle className="icon" aria-hidden="true" />
          {submitError}
        </p>
      )}

      <div className="cluster" style={{ justifyContent: 'flex-end' }}>
        <button type="button" onClick={handleBack} className="secondary" disabled={submitting}>
          <ArrowLeft className="icon" aria-hidden="true" />
          Back
        </button>
        <button type="button" onClick={handleConfirm} disabled={submitting || !plot}>
          <Check className="icon" aria-hidden="true" />
          {submitting ? 'Saving...' : 'Confirm weighing'}
        </button>
      </div>

      <style jsx>{`
        .summary-grid {
          display: flex;
          flex-wrap: wrap;
          gap: var(--space-4);
        }
        .summary-grid > div {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .summary-value {
          font-size: var(--text-md);
        }
        .summary-code {
          color: var(--muted);
          font-size: var(--text-xs);
        }
        .figure-unit {
          font-family: var(--font-body);
          font-size: var(--text-sm);
          font-weight: 400;
          color: var(--muted);
          margin-left: 4px;
        }
        .form-error {
          display: flex;
          align-items: center;
          gap: var(--space-1);
          color: var(--danger);
          font-size: var(--text-xs);
          margin: 0 0 var(--space-2);
        }
      `}</style>
    </div>
  );
}
