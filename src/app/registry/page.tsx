'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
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

const pageStyle: CSSProperties = {
  minHeight: '100vh',
  background: '#F5F3EE',
  padding: '32px 24px',
  fontFamily: "'IBM Plex Sans', sans-serif",
  color: '#1C1B19',
};

const layoutStyle: CSSProperties = {
  display: 'flex',
  gap: 24,
  maxWidth: 1200,
  margin: '0 auto',
  alignItems: 'flex-start',
};

const titleStyle: CSSProperties = {
  fontSize: 24,
  fontWeight: 600,
  margin: '0 auto 4px',
  maxWidth: 1200,
};

const subtitleStyle: CSSProperties = {
  fontSize: 14,
  color: '#6B6456',
  margin: '0 auto 24px',
  maxWidth: 1200,
};

const sidebarStyle: CSSProperties = {
  width: 320,
  flexShrink: 0,
  background: '#FFFFFF',
  border: '1px solid #C9C2B4',
  borderRadius: 2,
  padding: 16,
};

const mainPanelStyle: CSSProperties = {
  flex: 1,
  minWidth: 0,
  background: '#FFFFFF',
  border: '1px solid #C9C2B4',
  borderRadius: 2,
  padding: 24,
};

const inputStyle: CSSProperties = {
  border: '1px solid #C9C2B4',
  borderRadius: 2,
  padding: '8px 10px',
  fontSize: 14,
  fontFamily: "'IBM Plex Sans', sans-serif",
  background: '#FFFFFF',
  color: '#1C1B19',
  width: '100%',
  boxSizing: 'border-box',
};

const labelStyle: CSSProperties = {
  fontSize: 12,
  color: '#6B6456',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  display: 'block',
  margin: '0 0 4px',
};

const fieldStyle: CSSProperties = {
  marginBottom: 16,
};

const farmerListStyle: CSSProperties = {
  listStyle: 'none',
  margin: '12px 0 0',
  padding: 0,
  maxHeight: 420,
  overflowY: 'auto',
  border: '1px solid #C9C2B4',
  borderRadius: 2,
};

const farmerListItemStyle: CSSProperties = {
  width: '100%',
  textAlign: 'left',
  padding: '10px 12px',
  border: 'none',
  borderBottom: '1px solid #C9C2B4',
  background: '#FFFFFF',
  cursor: 'pointer',
  fontFamily: "'IBM Plex Sans', sans-serif",
  fontSize: 14,
  color: '#1C1B19',
  display: 'block',
};

const activeFarmerListItemStyle: CSSProperties = {
  ...farmerListItemStyle,
  background: '#F5F3EE',
  fontWeight: 600,
};

const farmerCodeStyle: CSSProperties = {
  fontFamily: "'IBM Plex Mono', monospace",
  fontSize: 12,
  color: '#6B6456',
  display: 'block',
  marginTop: 2,
};

const emptyStateStyle: CSSProperties = {
  fontSize: 14,
  color: '#6B6456',
  padding: '24px 0',
};

const sectionTitleStyle: CSSProperties = {
  fontSize: 16,
  fontWeight: 600,
  margin: '24px 0 12px',
};

const plotRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 0',
  borderBottom: '1px solid #C9C2B4',
};

const plotNameInputStyle: CSSProperties = {
  ...inputStyle,
  width: 'auto',
  flex: 1,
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
};

const secondaryButtonStyle: CSSProperties = {
  ...buttonStyle,
  background: '#FFFFFF',
  color: '#8A3B12',
};

const disabledButtonStyle: CSSProperties = {
  ...buttonStyle,
  background: '#C9C2B4',
  borderColor: '#C9C2B4',
  cursor: 'not-allowed',
};

const smallButtonStyle: CSSProperties = {
  ...secondaryButtonStyle,
  padding: '6px 10px',
  fontSize: 13,
};

const editorWrapStyle: CSSProperties = {
  marginTop: 16,
};

const statusStyle: CSSProperties = {
  fontSize: 14,
  color: '#6B6456',
  margin: '12px 0 0',
};

const errorStyle: CSSProperties = {
  fontSize: 14,
  color: '#8A3B12',
  margin: '12px 0 0',
};

const successStyle: CSSProperties = {
  fontSize: 14,
  color: '#1C1B19',
  background: '#F5F3EE',
  border: '1px solid #C9C2B4',
  borderRadius: 2,
  padding: '8px 12px',
  margin: '12px 0 0',
};

const footerRowStyle: CSSProperties = {
  display: 'flex',
  gap: 12,
  marginTop: 24,
  alignItems: 'center',
};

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
    <main style={pageStyle}>
      <h1 style={titleStyle}>Farmer &amp; plot registry</h1>
      <p style={subtitleStyle}>Keep farmer details and plot boundaries accurate and on file.</p>
      <div style={layoutStyle}>
        <aside style={sidebarStyle}>
          <label style={labelStyle} htmlFor="farmer-search">
            Search farmers
          </label>
          <input
            id="farmer-search"
            type="text"
            style={inputStyle}
            placeholder="Name or farmer code"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {searchError && <p style={errorStyle}>{searchError}</p>}
          {searchLoading ? (
            <p style={statusStyle}>Searching…</p>
          ) : farmers.length === 0 ? (
            <p style={emptyStateStyle}>No farmers found.</p>
          ) : (
            <ul style={farmerListStyle}>
              {farmers.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    style={f.id === selectedId ? activeFarmerListItemStyle : farmerListItemStyle}
                    onClick={() => loadFarmer(f.id)}
                  >
                    {f.name}
                    <span style={farmerCodeStyle}>{f.code}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section style={mainPanelStyle}>
          {!selectedId && <p style={emptyStateStyle}>Select a farmer to view or edit their record.</p>}
          {farmerLoading && <p style={statusStyle}>Loading farmer…</p>}
          {farmerError && <p style={errorStyle}>{farmerError}</p>}

          {farmer && !farmerLoading && (
            <>
              <div style={fieldStyle}>
                <label style={labelStyle} htmlFor="farmer-name">
                  Farmer name
                </label>
                <input
                  id="farmer-name"
                  type="text"
                  style={inputStyle}
                  value={nameDraft}
                  onChange={(e) => {
                    setNameDraft(e.target.value);
                    setSaveSuccess(false);
                  }}
                />
              </div>
              <div style={fieldStyle}>
                <label style={labelStyle}>Farmer code</label>
                <span style={farmerCodeStyle}>{farmer.code}</span>
              </div>

              <h2 style={sectionTitleStyle}>Plots</h2>
              {plotDrafts.length === 0 && <p style={emptyStateStyle}>No plots on file yet.</p>}
              {plotDrafts.map((plot, index) => (
                <div key={plot.id ?? `new-${index}`} style={plotRowStyle}>
                  <input
                    type="text"
                    style={plotNameInputStyle}
                    value={plot.name}
                    onChange={(e) => handlePlotNameChange(index, e.target.value)}
                  />
                  <span style={farmerCodeStyle}>{plot.polygon ? 'boundary set' : 'no boundary'}</span>
                  <button type="button" style={smallButtonStyle} onClick={() => setActivePlotIndex(index)}>
                    {activePlotIndex === index ? 'Editing' : 'Edit boundary'}
                  </button>
                </div>
              ))}

              <div style={footerRowStyle}>
                <button type="button" style={secondaryButtonStyle} onClick={handleAddPlot}>
                  Add plot
                </button>
              </div>

              {activePlot && (
                <div style={editorWrapStyle}>
                  <h3 style={sectionTitleStyle}>Boundary — {activePlot.name || 'untitled plot'}</h3>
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

              <div style={footerRowStyle}>
                <button
                  type="button"
                  style={canSave ? buttonStyle : disabledButtonStyle}
                  disabled={!canSave}
                  onClick={handleSave}
                >
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
                {saveError && <p style={errorStyle}>{saveError}</p>}
                {saveSuccess && <p style={successStyle}>Saved.</p>}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
