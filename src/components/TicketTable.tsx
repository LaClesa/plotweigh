'use client';

import { useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, Receipt } from 'lucide-react';
import type { TicketWithDetails } from '@/lib/types';

type SortKey = 'ticketCode' | 'farmerName' | 'plotLabel' | 'weightKg' | 'buyer' | 'createdAt';
type SortDirection = 'asc' | 'desc';

interface TicketTableProps {
  tickets: TicketWithDetails[];
}

const columns: { key: SortKey; label: string; align?: 'right' }[] = [
  { key: 'ticketCode', label: 'Ticket' },
  { key: 'farmerName', label: 'Farmer' },
  { key: 'plotLabel', label: 'Plot' },
  { key: 'weightKg', label: 'Weight (kg)', align: 'right' },
  { key: 'buyer', label: 'Buyer' },
  { key: 'createdAt', label: 'Time' },
];

function compareValues(a: TicketWithDetails, b: TicketWithDetails, key: SortKey): number {
  const av = a[key];
  const bv = b[key];
  if (typeof av === 'number' && typeof bv === 'number') return av - bv;
  return String(av).localeCompare(String(bv));
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function TicketTable({ tickets }: TicketTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('createdAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const sorted = useMemo(() => {
    const copy = [...tickets];
    copy.sort((a, b) => {
      const cmp = compareValues(a, b, sortKey);
      return sortDirection === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [tickets, sortKey, sortDirection]);

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  }

  return (
    <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'var(--space-2) var(--space-3)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <span className="figure-label">
          {tickets.length} ticket{tickets.length === 1 ? '' : 's'}
        </span>
      </div>
      {tickets.length === 0 ? (
        <div className="empty-state">
          <Receipt className="icon" aria-hidden="true" />
          <p>No tickets recorded for this filter.</p>
        </div>
      ) : (
        <table>
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => handleSort(col.key)}
                  style={{ textAlign: col.align ?? 'left', cursor: 'pointer', whiteSpace: 'nowrap' }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    {col.label}
                    {sortKey === col.key ? (
                      sortDirection === 'asc' ? (
                        <ArrowUp className="icon" aria-hidden="true" />
                      ) : (
                        <ArrowDown className="icon" aria-hidden="true" />
                      )
                    ) : null}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((ticket) => (
              <tr key={ticket.id}>
                <td className="mono">{ticket.ticketCode}</td>
                <td>{ticket.farmerName}</td>
                <td>{ticket.plotLabel}</td>
                <td className="mono" style={{ textAlign: 'right' }}>
                  {ticket.weightKg.toFixed(1)}
                </td>
                <td>{ticket.buyer}</td>
                <td className="mono">{formatTime(ticket.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
