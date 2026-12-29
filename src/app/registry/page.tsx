'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Users, MapPin, Plus, Pencil, Check, AlertTriangle, AlertCircle } from 'lucide-react';
import PlotEditor, { type EditablePolygon } from '@/components/PlotEditor';
import type { Farmer } from '@/lib/types';

interface PlotDraft {
  id?: string;
  name: string;
  polygon: EditablePolygon | null;
}

const SEARCH_DEBOUNCE_MS = 200;

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (data && typeof data.error === 'string' && data.error.length > 0) {
      return data.error;
    }
  } catch {
    // response body was not JSON
  }
  return fallback;
}

function toPlotDrafts(farmerData: Farmer): PlotDraft[] {
  return farmerData.plots.map((plot) => ({
    id: plot.id,
    name: plot.plotCode,
    polygon: plot.geojson ? ((plot.geojson as unknown) as EditablePolygon) : null,
  }));
}

export default function RegistryPage() {
  const [query, setQuery] = useState('');
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [farmer, setFarmer] = useState<Farmer | null>(null);
  const [farmerLoading, setFarmerLoading] = useState(false);
  const [farmerError, setFarmerError] = useState<string | null>(null);

  const [nameDraft, setNameDraft] = useState('');
  const [plotDrafts, setPlotDrafts] = useState<PlotDraft[]>([]);
  const [activePlotIndex, setActivePlotIndex] = useState<number | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    const handle = setTimeout(() => {
      setSearchLoading(true);
      setSearchError(null);
      fetch(`/api/farmers?q=${encodeURIComponent(query)}&limit=20`)
        .then(async (res) => {
          if (!res.ok) {
            throw new Error(await readErrorMessage(res, 'Could not load farmers'));
          }
          return res.json() as Promise<Farmer[]>;
        })
        .then(setFarmers)
        .catch((err: unknown) => {
          setFarmers([]);
          setSearchError(err instanceof Error ? err.message : 'Could not load farmers');
        })
        .finally(() => setSearchLoading(false));
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [query]);

  const loadFarmer = useCallback((id: string) => {
    setSelectedId(id);
    setFarmerLoading(true);
    setFarmerError(null);
    setSaveError(null);
    setSaveSuccess(false);
    setActivePlotIndex(null);
    fetch(`/api/farmers/${encodeURIComponent(id)}`)
      .then(async (res) => {
        if (res.status === 404) {
          throw new Error('Farmer not found. It may have been removed.');
        }
        if (!res.ok) {
          throw new Error(await readErrorMessage(res, 'Could not load farmer'));
        }
        return res.json() as Promise<Farmer>;
      })
      .then((data) => {
        setFarmer(data);
        setNameDraft(data.name);
        setPlotDrafts(toPlotDrafts(data));
      })
      .catch((err: unknown) => {
        setFarmer(null);
        setFarmerError(err instanceof Error ? err.message : 'Could not load farmer');
      })
      .finally(() => setFarmerLoading(false));
  }, []);

  function handleAddPlot() {
    setPlotDrafts((prev) => {
      const next = [...prev, { name: 'New plot', polygon: null }];
      setActivePlotIndex(next.length - 1);
      return next;
    });
    setSaveSuccess(false);
  }

  function handlePlotNameChange(index: number, value: string) {
    setPlotDrafts((prev) => prev.map((p, i) => (i === index ? { ...p, name: value } : p)));
    setSaveSuccess(false);
  }

  function handlePlotPolygonChange(index: number, polygon: EditablePolygon | null) {
    setPlotDrafts((prev) => prev.map((p, i) => (i === index ? { ...p, polygon } : p)));
    setSaveSuccess(false);
  }

  const activePlot = activePlotIndex !== null ? plotDrafts[activePlotIndex] ?? null : null;

  async function handleSave() {
    if (!selectedId) return;
    const trimmedName = nameDraft.trim();
    if (!trimmedName) {
      setSaveError('Farmer name cannot be empty.');
      return;
    }
    const missingPolygon = plotDrafts.find((p) => !p.polygon);
    if (missingPolygon) {
      setSaveError(`Plot "${missingPolygon.name}" has no boundary drawn yet.`);
      return;
    }
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    try {
      const res = await fetch(`/api/farmers/${encodeURIComponent(selectedId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          plots: plotDrafts.map((p) => ({
            id: p.id,
            name: p.name.trim(),
            polygon: p.polygon,
          })),
        }),
      });
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, 'Could not save changes'));
      }
      const updated: Farmer = await res.json();
      setFarmer(updated);
      setNameDraft(updated.name);
      setPlotDrafts(toPlotDrafts(updated));
      setSaveSuccess(true);
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : 'Could not save changes');
    } finally {
      setSaving(false);
    }
  }

  const canSave = useMemo(() => !saving && !!selectedId, [saving, selectedId]);

  return (
    <div className="stack-loose">
      <header className="stack-tight">
        <p className="kicker">Registry</p>
        <h1 className="page-title">Farmer &amp; plot registry</h1>
        <p className="page-lede">Keep farmer details and plot boundaries accurate and on file.</p>
      </header>

      <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <aside className="panel" style={{ width: 320, flexShrink: 0 }}>
          <div className="field search-field" style={{ marginBottom: 'var(--space-2)' }}>
            <label className="field-label" htmlFor="farmer-search">
              Search farmers
            </label>
            <Search className="icon" aria-hidden="true" />
            <input
              id="farmer-search"
              type="text"
              placeholder="Name or farmer code"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {searchError && (
            <span className="pill pill-danger">
              <AlertCircle className="icon" aria-hidden="true" />
              {searchError}
            </span>
          )}
          {searchLoading ? (
            <p className="text-muted">Searching…</p>
          ) : farmers.length === 0 ? (
            <div className="empty-state">
              <Users className="icon" aria-hidden="true" />
              <p>No farmers found.</p>
            </div>
          ) : (
            <ul
              style={{
                listStyle: 'none',
                margin: 'var(--space-2) 0 0',
                padding: 0,
                maxHeight: 420,
                overflowY: 'auto',
                borderTop: '1px solid var(--border)',
              }}
            >
              {farmers.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    className="plain"
                    onClick={() => loadFarmer(f.id)}
                    style={{
                      width: '100%',
                      justifyContent: 'flex-start',
                      textAlign: 'left',
                      borderRadius: 0,
                      borderBottom: '1px solid var(--border)',
                      padding: 'var(--space-2)',
                      background: f.id === selectedId ? 'var(--background)' : 'transparent',
                      fontWeight: f.id === selectedId ? 600 : 400,
                    }}
                  >
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-start' }}>
                      <span>{f.name}</span>
                      <span className="mono text-muted" style={{ fontSize: 'var(--text-xs)' }}>
                        {f.code}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className="panel" style={{ flex: 1, minWidth: 320 }}>
          {!selectedId && (
            <div className="empty-state">
              <Users className="icon" aria-hidden="true" />
              <p>Select a farmer to view or edit their record.</p>
            </div>
          )}
          {farmerLoading && <p className="text-muted">Loading farmer…</p>}
          {farmerError && (
            <span className="pill pill-danger">
              <AlertCircle className="icon" aria-hidden="true" />
              {farmerError}
            </span>
          )}

          {farmer && !farmerLoading && (
            <div className="stack">
              <div className="field">
                <label className="field-label" htmlFor="farmer-name">
                  Farmer name
                </label>
                <input
                  id="farmer-name"
                  type="text"
                  value={nameDraft}
                  onChange={(e) => {
                    setNameDraft(e.target.value);
                    setSaveSuccess(false);
                  }}
                />
              </div>
              <div className="field">
                <label className="field-label">Farmer code</label>
                <span className="mono text-muted">{farmer.code}</span>
              </div>

              <div>
                <div className="cluster" style={{ justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
                  <h2 style={{ fontSize: 'var(--text-md)', display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                    <MapPin className="icon" aria-hidden="true" />
                    Plots
                  </h2>
                  <span className="mono text-muted" style={{ fontSize: 'var(--text-xs)' }}>
                    {plotDrafts.length} plot{plotDrafts.length === 1 ? '' : 's'}
                  </span>
                </div>

                {plotDrafts.length === 0 && (
                  <div className="empty-state">
                    <MapPin className="icon" aria-hidden="true" />
                    <p>No plots on file yet.</p>
                  </div>
                )}

                <div className="stack-tight">
                  {plotDrafts.map((plot, index) => (
                    <div
                      key={plot.id ?? `new-${index}`}
                      className="cluster"
                      style={{ justifyContent: 'space-between', padding: 'var(--space-1) 0', borderBottom: '1px solid var(--border)' }}
                    >
                      <input
                        type="text"
                        value={plot.name}
                        onChange={(e) => handlePlotNameChange(index, e.target.value)}
                        style={{ flex: 1 }}
                      />
                      {plot.polygon ? (
                        <span className="pill pill-success">
                          <Check className="icon" aria-hidden="true" />
                          boundary set
                        </span>
                      ) : (
                        <span className="pill pill-warning">
                          <AlertTriangle className="icon" aria-hidden="true" />
                          no boundary
                        </span>
                      )}
                      <button type="button" className="secondary" onClick={() => setActivePlotIndex(index)}>
                        <Pencil className="icon" aria-hidden="true" />
                        {activePlotIndex === index ? 'Editing' : 'Edit boundary'}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="toolbar" style={{ marginTop: 'var(--space-3)', marginBottom: 0 }}>
                  <button type="button" className="secondary" onClick={handleAddPlot}>
                    <Plus className="icon" aria-hidden="true" />
                    Add plot
                  </button>
                </div>
              </div>

              {activePlot && (
                <div className="stack-tight">
                  <h3 style={{ fontSize: 'var(--text-md)' }}>Boundary — {activePlot.name || 'untitled plot'}</h3>
                  <PlotEditor
                    initialPolygon={activePlot.polygon ?? undefined}
                    onChange={(polygon) => {
                      if (activePlotIndex !== null) {
                        handlePlotPolygonChange(activePlotIndex, polygon);
                      }
                    }}
                  />
                </div>
              )}

              <div className="cluster" style={{ marginTop: 'var(--space-2)' }}>
                <button type="button" disabled={!canSave} onClick={handleSave}>
                  <Check className="icon" aria-hidden="true" />
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
                {saveError && (
                  <span className="pill pill-danger">
                    <AlertCircle className="icon" aria-hidden="true" />
                    {saveError}
                  </span>
                )}
                {saveSuccess && (
                  <span className="pill pill-success">
                    <Check className="icon" aria-hidden="true" />
                    Saved.
                  </span>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
