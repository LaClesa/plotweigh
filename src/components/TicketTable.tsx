'use client';

import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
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

const wrapperStyle: CSSProperties = {
  border: '1px solid #C9C2B4',
  borderRadius: '2px',
  overflow: 'hidden',
  backgroundColor: '#FFFFFF',
};

const tableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontFamily: 'IBM Plex Sans, sans-serif',
  color: '#1C1B19',
};

const thStyle: CSSProperties = {
  padding: '10px 12px',
  borderBottom: '1px solid #C9C2B4',
  fontSize: '13px',
  fontWeight: 600,
  color: '#6B6456',
  userSelect: 'none',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  background: '#F5F3EE',
};

const tdStyle: CSSProperties = {
  padding: '8px 12px',
  borderBottom: '1px solid #C9C2B4',
  fontSize: '14px',
};

const tdMonoStyle: CSSProperties = {
  ...tdStyle,
  fontFamily: 'IBM Plex Mono, monospace',
};

const emptyStyle: CSSProperties = {
  padding: '24px',
  textAlign: 'center',
  color: '#6B6456',
  fontFamily: 'IBM Plex Sans, sans-serif',
  border: '1px solid #C9C2B4',
  borderRadius: '2px',
  backgroundColor: '#FFFFFF',
};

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

  if (tickets.length === 0) {
    return <div style={emptyStyle}>No tickets recorded for this filter.</div>;
  }

  return (
    <div style={wrapperStyle}>
      <table style={tableStyle}>
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                onClick={() => handleSort(col.key)}
                style={{ ...thStyle, textAlign: col.align ?? 'left' }}
              >
                {col.label}
                {sortKey === col.key ? (sortDirection === 'asc' ? ' \u2191' : ' \u2193') : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((ticket) => (
            <tr key={ticket.id}>
              <td style={tdMonoStyle}>{ticket.ticketCode}</td>
              <td style={tdStyle}>{ticket.farmerName}</td>
              <td style={tdStyle}>{ticket.plotLabel}</td>
              <td style={{ ...tdMonoStyle, textAlign: 'right' }}>{ticket.weightKg.toFixed(1)}</td>
              <td style={tdStyle}>{ticket.buyer}</td>
              <td style={tdMonoStyle}>{formatTime(ticket.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
