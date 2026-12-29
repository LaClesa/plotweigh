'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, X, AlertCircle } from 'lucide-react';
import TicketTable from '@/components/TicketTable';
import type { TicketWithDetails } from '@/lib/types';

const DEBOUNCE_MS = 300;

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

  const totalWeightKg = useMemo(() => tickets.reduce((sum, t) => sum + t.weightKg, 0), [tickets]);

  return (
    <div className="stack-loose">
      <header className="stack-tight">
        <p className="kicker">Tickets</p>
        <h1 className="page-title">Daily ticket log</h1>
        <p className="page-lede">Every weighing, traceable to a farmer and a plot.</p>
      </header>

      <div className="toolbar">
        <div className="field" style={{ marginBottom: 0 }}>
          <label className="field-label" htmlFor="day-filter">
            Day
          </label>
          <input
            id="day-filter"
            type="date"
            style={{ minWidth: 160 }}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label className="field-label" htmlFor="buyer-filter">
            Buyer
          </label>
          <input
            id="buyer-filter"
            type="text"
            placeholder="Buyer name"
            style={{ minWidth: 160 }}
            value={buyerInput}
            onChange={(e) => setBuyerInput(e.target.value)}
          />
        </div>
        <button type="button" className="secondary" onClick={handleClear}>
          <X className="icon" aria-hidden="true" />
          Clear
        </button>
        <a
          href={exportHref}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-1)',
            minHeight: 44,
            background: 'var(--accent)',
            color: 'var(--on-accent)',
            border: '1px solid var(--accent)',
            borderRadius: 'var(--radius)',
            padding: '0 var(--space-3)',
            fontWeight: 500,
            textDecoration: 'none',
          }}
        >
          <Download className="icon" aria-hidden="true" />
          Export CSV
        </a>
      </div>

      <div className="panel cluster" style={{ gap: 'var(--space-5)' }}>
        <div>
          <div className="figure">{tickets.length}</div>
          <div className="figure-label">Tickets this filter</div>
        </div>
        <div>
          <div className="figure">{totalWeightKg.toFixed(1)}</div>
          <div className="figure-label">Total kg</div>
        </div>
      </div>

      {error && (
        <span className="pill pill-danger">
          <AlertCircle className="icon" aria-hidden="true" />
          {error}
        </span>
      )}
      {loading ? <p className="text-muted">Loading tickets…</p> : <TicketTable tickets={tickets} />}
    </div>
  );
}
