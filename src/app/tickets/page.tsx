'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import TicketTable from '@/components/TicketTable';
import type { TicketWithDetails } from '@/lib/types';

const DEBOUNCE_MS = 300;

const pageStyle: CSSProperties = {
  minHeight: '100vh',
  background: '#F5F3EE',
  padding: '32px 24px',
  fontFamily: "'IBM Plex Sans', sans-serif",
  color: '#1C1B19',
};

const headerRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-end',
  justifyContent: 'space-between',
  gap: 16,
  maxWidth: 1100,
  margin: '0 auto 24px',
};

const titleStyle: CSSProperties = {
  fontSize: 24,
  fontWeight: 600,
  margin: 0,
};

const subtitleStyle: CSSProperties = {
  fontSize: 14,
  color: '#6B6456',
  margin: '4px 0 0',
};

const filtersStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 12,
  alignItems: 'flex-end',
};

const fieldStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
};

const labelStyle: CSSProperties = {
  fontSize: 12,
  color: '#6B6456',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};

const inputStyle: CSSProperties = {
  border: '1px solid #C9C2B4',
  borderRadius: 2,
  padding: '8px 10px',
  fontSize: 14,
  fontFamily: "'IBM Plex Sans', sans-serif",
  background: '#FFFFFF',
  color: '#1C1B19',
  minWidth: 160,
};

const buttonStyle: CSSProperties = {
  border: '1px solid #8A3B12',
  borderRadius: 2,
  padding: '8px 16px',
  fontSize: 14,
  fontWeight: 600,
  background: '#8A3B12',
  color: '#FFFFFF',
  cursor: 'pointer',
  textDecoration: 'none',
  display: 'inline-block',
  lineHeight: '20px',
};

const secondaryButtonStyle: CSSProperties = {
  ...buttonStyle,
  background: '#FFFFFF',
  color: '#8A3B12',
};

const contentStyle: CSSProperties = {
  maxWidth: 1100,
  margin: '0 auto',
};

const statusStyle: CSSProperties = {
  fontSize: 14,
  color: '#6B6456',
  padding: '24px 0',
};

const errorStyle: CSSProperties = {
  fontSize: 14,
  color: '#8A3B12',
  padding: '12px 0',
};

export default function TicketsPage() {
  const [day, setDay] = useState('');
  const [buyerInput, setBuyerInput] = useState('');
  const [buyer, setBuyer] = useState('');
  const [tickets, setTickets] = useState<TicketWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handle = setTimeout(() => setBuyer(buyerInput.trim()), DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [buyerInput]);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (day) params.set('day', day);
    if (buyer) params.set('buyer', buyer);
    return params.toString();
  }, [day, buyer]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/tickets${query ? `?${query}` : ''}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Failed to load tickets (${res.status})`);
        }
        return res.json() as Promise<TicketWithDetails[]>;
      })
      .then((data) => {
        if (!cancelled) setTickets(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load tickets');
          setTickets([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  const handleClear = useCallback(() => {
    setDay('');
    setBuyerInput('');
    setBuyer('');
  }, []);

  const exportHref = `/api/tickets/export${query ? `?${query}` : ''}`;

  return (
    <main style={pageStyle}>
      <div style={headerRowStyle}>
        <div>
          <h1 style={titleStyle}>Daily ticket log</h1>
          <p style={subtitleStyle}>Every weighing, traceable to a farmer and a plot.</p>
        </div>
        <div style={filtersStyle}>
          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="day-filter">
              Day
            </label>
            <input
              id="day-filter"
              type="date"
              style={inputStyle}
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle} htmlFor="buyer-filter">
              Buyer
            </label>
            <input
              id="buyer-filter"
              type="text"
              placeholder="Buyer name"
              style={inputStyle}
              value={buyerInput}
              onChange={(e) => setBuyerInput(e.target.value)}
            />
          </div>
          <button type="button" style={secondaryButtonStyle} onClick={handleClear}>
            Clear
          </button>
          <a href={exportHref} style={buttonStyle}>
            Export CSV
          </a>
        </div>
      </div>
      <div style={contentStyle}>
        {error && <p style={errorStyle}>{error}</p>}
        {loading ? (
          <p style={statusStyle}>Loading tickets…</p>
        ) : (
          <TicketTable tickets={tickets} />
        )}
      </div>
    </main>
  );
}
