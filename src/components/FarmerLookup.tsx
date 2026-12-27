'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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
      <input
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
      />
      {loading && <div className="status">Searching...</div>}
      {error && <div className="status error">{error}</div>}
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
                <span className="code">{farmer.code}</span>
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
          font-family: 'IBM Plex Sans', sans-serif;
        }
        input {
          width: 100%;
          box-sizing: border-box;
          padding: 14px 16px;
          font-size: 20px;
          font-family: 'IBM Plex Mono', monospace;
          background: #FFFFFF;
          color: #1C1B19;
          border: 1px solid #C9C2B4;
          border-radius: 2px;
          outline: none;
        }
        input:focus {
          border-color: #8A3B12;
        }
        input::placeholder {
          color: #6B6456;
        }
        .status {
          margin-top: 6px;
          font-size: 13px;
          color: #6B6456;
        }
        .status.error {
          color: #8A3B12;
        }
        .results {
          position: absolute;
          z-index: 10;
          top: 100%;
          left: 0;
          right: 0;
          margin: 4px 0 0;
          padding: 0;
          list-style: none;
          background: #FFFFFF;
          border: 1px solid #C9C2B4;
          border-radius: 2px;
          max-height: 320px;
          overflow-y: auto;
        }
        .results li + li {
          border-top: 1px solid #C9C2B4;
        }
        .results button {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          padding: 10px 16px;
          background: none;
          border: none;
          text-align: left;
          cursor: pointer;
          font-family: 'IBM Plex Sans', sans-serif;
          font-size: 15px;
          color: #1C1B19;
        }
        .results button.active,
        .results button:hover {
          background: #F5F3EE;
        }
        .code {
          font-family: 'IBM Plex Mono', monospace;
          font-weight: 600;
          color: #8A3B12;
          min-width: 72px;
        }
        .name {
          flex: 1;
        }
        .village {
          font-size: 13px;
          color: #6B6456;
        }
      `}</style>
    </div>
  );
}
