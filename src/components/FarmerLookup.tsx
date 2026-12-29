'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Search, User, AlertTriangle } from 'lucide-react';
import type { Farmer } from '@/lib/types';

interface FarmerLookupProps {
  onSelect: (farmer: Farmer) => void;
  placeholder?: string;
}

const DEBOUNCE_MS = 150;

export default function FarmerLookup({
  onSelect,
  placeholder = 'Scan or type farmer ID / name',
}: FarmerLookupProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Farmer[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Guards against an older, slower request overwriting a newer one's results
  const requestIdRef = useRef(0);

  const runSearch = useCallback(async (q: string) => {
    const requestId = ++requestIdRef.current;
    if (q.trim().length === 0) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/farmers?q=${encodeURIComponent(q)}&limit=8`);
      if (!res.ok) throw new Error(`Search failed (${res.status})`);
      const data: Farmer[] = await res.json();
      if (requestId === requestIdRef.current) {
        setResults(data);
        setActiveIndex(0);
      }
    } catch (err) {
      if (requestId === requestIdRef.current) {
        setError(err instanceof Error ? err.message : 'Search failed');
        setResults([]);
      }
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSearch(query), DEBOUNCE_MS);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, runSearch]);

  function handleSelect(farmer: Farmer) {
    onSelect(farmer);
    setQuery('');
    setResults([]);
    setActiveIndex(0);
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const farmer = results[activeIndex];
      if (farmer) handleSelect(farmer);
    } else if (e.key === 'Escape') {
      setResults([]);
    }
  }

  return (
    <div className="farmer-lookup">
      <div className="search-field">
        <Search className="icon" aria-hidden="true" />
        <input
          id="farmer-lookup"
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          aria-label="Farmer lookup"
          className="mono"
        />
      </div>
      {loading && <p className="status">Searching...</p>}
      {error && (
        <p className="status error">
          <AlertTriangle className="icon" aria-hidden="true" />
          {error}
        </p>
      )}
      {results.length > 0 && (
        <ul className="results">
          {results.map((farmer, i) => (
            <li key={farmer.id}>
              <button
                type="button"
                className={i === activeIndex ? 'active' : ''}
                onMouseEnter={() => setActiveIndex(i)}
                onClick={() => handleSelect(farmer)}
              >
                <User className="icon row-icon" aria-hidden="true" />
                <span className="code mono">{farmer.code}</span>
                <span className="name">{farmer.name}</span>
                {farmer.village && <span className="village">{farmer.village}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <style jsx>{`
        .farmer-lookup {
          position: relative;
          width: 100%;
        }
        .search-field input {
          width: 100%;
          font-size: var(--text-md);
        }
        .status {
          display: flex;
          align-items: center;
          gap: var(--space-1);
          margin: var(--space-1) 0 0;
          font-size: var(--text-xs);
          color: var(--muted);
        }
        .status.error {
          color: var(--danger);
        }
        .results {
          position: absolute;
          z-index: 10;
          top: 100%;
          left: 0;
          right: 0;
          margin: var(--space-1) 0 0;
          padding: 0;
          list-style: none;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          box-shadow: var(--elevation);
          max-height: 320px;
          overflow-y: auto;
        }
        .results li + li {
          border-top: 1px solid var(--border);
        }
        .results button {
          display: flex;
          align-items: center;
          gap: var(--space-1);
          width: 100%;
          min-height: 44px;
          padding: var(--space-1) var(--space-2);
          background: none;
          border: none;
          border-radius: 0;
          text-align: left;
          font-size: var(--text-sm);
          color: var(--text);
        }
        .results button.active,
        .results button:hover {
          background: var(--background);
        }
        .row-icon {
          color: var(--muted);
        }
        .code {
          font-weight: 600;
          color: var(--accent);
          min-width: 76px;
        }
        .name {
          flex: 1;
        }
        .village {
          font-size: var(--text-xs);
          color: var(--muted);
        }
      `}</style>
    </div>
  );
}
