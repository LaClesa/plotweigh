-- PlotWeigh schema. Run once against an empty database.
-- pgcrypto is needed for gen_random_uuid(); postgis for plot geometry.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE farmers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_code text NOT NULL UNIQUE,
  name text NOT NULL,
  phone text,
  village text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER farmers_set_updated_at
  BEFORE UPDATE ON farmers
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX farmers_name_idx ON farmers USING gin (to_tsvector('simple', name));

CREATE TABLE plots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id uuid NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  plot_code text NOT NULL UNIQUE,
  -- SRID 4326 (lon/lat) so coordinates round-trip with Leaflet/GeoJSON without reprojection
  geom geometry(Polygon, 4326) NOT NULL,
  -- geography cast gives area in square meters regardless of latitude distortion
  area_ha numeric(10,4) GENERATED ALWAYS AS (ST_Area(geom::geography) / 10000.0) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT plots_geom_valid CHECK (ST_IsValid(geom))
);

CREATE TRIGGER plots_set_updated_at
  BEFORE UPDATE ON plots
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX plots_geom_gix ON plots USING GIST (geom);
CREATE INDEX plots_farmer_id_idx ON plots (farmer_id);

CREATE SEQUENCE ticket_code_seq START 1;

CREATE TABLE tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- app code normally supplies ticket_code explicitly (see src/lib/ticketId.ts);
  -- the default is a fallback so a direct INSERT never fails on a missing value
  ticket_code text NOT NULL UNIQUE DEFAULT ('TCK-' || lpad(nextval('ticket_code_seq')::text, 6, '0')),
  farmer_id uuid NOT NULL REFERENCES farmers(id),
  plot_id uuid NOT NULL REFERENCES plots(id),
  weight_kg numeric(10,2) NOT NULL CHECK (weight_kg > 0),
  buyer_name text NOT NULL,
  moisture_pct numeric(5,2) CHECK (moisture_pct IS NULL OR (moisture_pct >= 0 AND moisture_pct <= 100)),
  notes text,
  weighed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX tickets_weighed_at_idx ON tickets (weighed_at);
CREATE INDEX tickets_buyer_name_idx ON tickets (buyer_name);
CREATE INDEX tickets_farmer_id_idx ON tickets (farmer_id);

-- A foreign key can't express "this plot belongs to this farmer"; without this
-- trigger a ticket could point at a real plot owned by a different farmer.
CREATE OR REPLACE FUNCTION tickets_plot_farmer_match() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM plots WHERE id = NEW.plot_id AND farmer_id = NEW.farmer_id
  ) THEN
    RAISE EXCEPTION 'plot % does not belong to farmer %', NEW.plot_id, NEW.farmer_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tickets_plot_farmer_match_trg
  BEFORE INSERT OR UPDATE ON tickets
  FOR EACH ROW EXECUTE FUNCTION tickets_plot_farmer_match();
