'use client';

import { useCallback, useState } from 'react';
import type { CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import FarmerLookup from '@/components/FarmerLookup';
import type { Farmer } from '@/lib/types';

const pageStyle: CSSProperties = {
  minHeight: '100vh',
  backgroundColor: '#F5F3EE',
  color: '#1C1B19',
  fontFamily: 'IBM Plex Sans, sans-serif',
  padding: '32px 24px',
  maxWidth: '640px',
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

const cardStyle: CSSProperties = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #C9C2B4',
  borderRadius: '2px',
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
};

const labelStyle: CSSProperties = {
  fontSize: '12px',
  fontWeight: 600,
  color: '#6B6456',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  marginTop: '16px',
  marginBottom: '6px',
};

const inputStyle: CSSProperties = {
  fontFamily: 'IBM Plex Mono, monospace',
  fontSize: '18px',
  padding: '10px 12px',
  border: '1px solid #C9C2B4',
  borderRadius: '2px',
  backgroundColor: '#FFFFFF',
  color: '#1C1B19',
};

const selectedFarmerStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'baseline',
  backgroundColor: '#F5F3EE',
  border: '1px solid #C9C2B4',
  borderRadius: '2px',
  padding: '10px 12px',
  marginTop: '8px',
};

const farmerNameStyle: CSSProperties = {
  fontSize: '16px',
  fontWeight: 600,
};

const farmerCodeStyle: CSSProperties = {
  fontFamily: 'IBM Plex Mono, monospace',
  fontSize: '13px',
  color: '#6B6456',
};

const plotListStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px',
};

const plotButtonStyle: CSSProperties = {
  fontFamily: 'IBM Plex Sans, sans-serif',
  fontSize: '14px',
  padding: '8px 14px',
  border: '1px solid #C9C2B4',
  borderRadius: '2px',
  backgroundColor: '#FFFFFF',
  color: '#1C1B19',
  cursor: 'pointer',
};

const activePlotButtonStyle: CSSProperties = {
  ...plotButtonStyle,
  backgroundColor: '#8A3B12',
  borderColor: '#8A3B12',
  color: '#FFFFFF',
};

const errorTextStyle: CSSProperties = {
  color: '#8A3B12',
  fontSize: '13px',
  marginTop: '12px',
};

const actionsRowStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '12px',
  marginTop: '24px',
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
    <main style={pageStyle}>
      <h1 style={titleStyle}>New weighing</h1>
      <p style={subtitleStyle}>Find the farmer, confirm the plot, record the weight.</p>

      <div style={cardStyle}>
        <span style={labelStyle}>Farmer</span>
        <FarmerLookup onSelect={handleFarmerSelect} />

        {farmer && (
          <div style={selectedFarmerStyle}>
            <span style={farmerNameStyle}>{farmer.name}</span>
            <span style={farmerCodeStyle}>{farmer.code}</span>
          </div>
        )}

        {farmer && farmer.plots.length > 0 && (
          <>
            <span style={labelStyle}>Plot</span>
            <div style={plotListStyle}>
              {farmer.plots.map((plot) => (
                <button
                  type="button"
                  key={plot.id}
                  onClick={() => setPlotId(plot.id)}
                  style={plot.id === plotId ? activePlotButtonStyle : plotButtonStyle}
                >
                  {plot.plotCode}
                </button>
              ))}
            </div>
          </>
        )}

        {farmer && farmer.plots.length === 0 && (
          <p style={errorTextStyle}>
            No plot is registered for this farmer. Add one in the registry before weighing.
          </p>
        )}

        <label style={labelStyle} htmlFor="weight-kg">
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
          style={inputStyle}
          placeholder="0.0"
        />

        <label style={labelStyle} htmlFor="buyer-name">
          Buyer
        </label>
        <input
          id="buyer-name"
          type="text"
          value={buyerName}
          onChange={(e) => setBuyerName(e.target.value)}
          style={inputStyle}
          placeholder="Buyer name"
        />

        {error && <p style={errorTextStyle}>{error}</p>}

        <div style={actionsRowStyle}>
          <button type="button" onClick={handleReset} style={secondaryButtonStyle}>
            Clear
          </button>
          <button type="button" onClick={handleContinue} style={primaryButtonStyle}>
            Continue to plot check
          </button>
        </div>
      </div>
    </main>
  );
}
