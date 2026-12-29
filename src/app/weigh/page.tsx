'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { User, MapPin, Scale, Receipt, AlertTriangle, RotateCcw, ArrowRight } from 'lucide-react';
import FarmerLookup from '@/components/FarmerLookup';
import type { Farmer } from '@/lib/types';

export default function WeighPage() {
  const router = useRouter();
  const [farmer, setFarmer] = useState<Farmer | null>(null);
  const [plotId, setPlotId] = useState<string | null>(null);
  const [weightKg, setWeightKg] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleFarmerSelect = useCallback((selected: Farmer) => {
    setFarmer(selected);
    setError(null);
    // A farmer with exactly one plot never needs a plot-selection click.
    setPlotId(selected.plots.length === 1 ? (selected.plots[0]?.id ?? null) : null);
  }, []);

  function handleReset() {
    setFarmer(null);
    setPlotId(null);
    setWeightKg('');
    setBuyerName('');
    setError(null);
  }

  function handleContinue() {
    if (!farmer) {
      setError('Select a farmer first.');
      return;
    }
    if (farmer.plots.length === 0) {
      setError('This farmer has no registered plot. Add one in the registry.');
      return;
    }
    if (!plotId) {
      setError('Select which plot this delivery came from.');
      return;
    }
    const weight = Number(weightKg);
    if (!Number.isFinite(weight) || weight <= 0) {
      setError('Enter a weight greater than zero.');
      return;
    }
    if (buyerName.trim().length === 0) {
      setError('Enter the buyer name.');
      return;
    }

    const plot = farmer.plots.find((p) => p.id === plotId);
    // Ticket draft travels through the URL to the plot-check screen, which is
    // the step that actually calls POST /api/tickets.
    const params = new URLSearchParams({
      farmerId: farmer.id,
      farmerName: farmer.name,
      farmerCode: farmer.code,
      plotName: plot?.plotCode ?? '',
      weightKg: String(weight),
      buyerName: buyerName.trim(),
    });
    router.push(`/weigh/plot/${plotId}?${params.toString()}`);
  }

  return (
    <div className="container-narrow stack-loose">
      <div className="stack-tight">
        <p className="kicker">Weighbridge</p>
        <h1 className="page-title">New weighing</h1>
        <p className="page-lede">Find the farmer, confirm the plot, record the weight.</p>
      </div>

      <div className="card stack">
        <div className="field">
          <label className="field-label cluster" htmlFor="farmer-lookup">
            <User className="icon" aria-hidden="true" />
            Farmer
          </label>
          <FarmerLookup onSelect={handleFarmerSelect} />

          {farmer && (
            <div className="selected-farmer">
              <span className="selected-farmer-name">{farmer.name}</span>
              <span className="selected-farmer-code mono">{farmer.code}</span>
            </div>
          )}
        </div>

        {farmer && farmer.plots.length > 0 && (
          <div className="field">
            <span className="field-label cluster">
              <MapPin className="icon" aria-hidden="true" />
              Plot
            </span>
            <div className="cluster">
              {farmer.plots.map((plot) => (
                <button
                  type="button"
                  key={plot.id}
                  onClick={() => setPlotId(plot.id)}
                  className={plot.id === plotId ? '' : 'secondary'}
                >
                  {plot.plotCode}
                </button>
              ))}
            </div>
          </div>
        )}

        {farmer && farmer.plots.length === 0 && (
          <p className="form-error">
            <AlertTriangle className="icon" aria-hidden="true" />
            No plot is registered for this farmer. Add one in the registry before weighing.
          </p>
        )}

        <div className="field">
          <label className="field-label cluster" htmlFor="weight-kg">
            <Scale className="icon" aria-hidden="true" />
            Weight (kg)
          </label>
          <input
            id="weight-kg"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.1"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            placeholder="0.0"
            className="mono"
            style={{ fontSize: 'var(--text-lg)' }}
          />
        </div>

        <div className="field">
          <label className="field-label cluster" htmlFor="buyer-name">
            <Receipt className="icon" aria-hidden="true" />
            Buyer
          </label>
          <input
            id="buyer-name"
            type="text"
            value={buyerName}
            onChange={(e) => setBuyerName(e.target.value)}
            placeholder="Buyer name"
          />
        </div>

        {error && (
          <p className="form-error">
            <AlertTriangle className="icon" aria-hidden="true" />
            {error}
          </p>
        )}

        <div className="cluster" style={{ justifyContent: 'flex-end' }}>
          <button type="button" onClick={handleReset} className="secondary">
            <RotateCcw className="icon" aria-hidden="true" />
            Clear
          </button>
          <button type="button" onClick={handleContinue}>
            Continue to plot check
            <ArrowRight className="icon" aria-hidden="true" />
          </button>
        </div>
      </div>

      <style jsx>{`
        .selected-farmer {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          gap: var(--space-2);
          background: var(--background);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          padding: var(--space-1) var(--space-2);
          margin-top: var(--space-1);
        }
        .selected-farmer-name {
          font-family: var(--font-display);
          font-weight: 600;
          font-size: var(--text-md);
        }
        .selected-farmer-code {
          color: var(--muted);
          font-size: var(--text-xs);
        }
        .form-error {
          display: flex;
          align-items: center;
          gap: var(--space-1);
          color: var(--danger);
          font-size: var(--text-xs);
          margin: 0;
        }
      `}</style>
    </div>
  );
}
