export interface GeoJSONPolygon {
  type: 'Polygon';
  coordinates: number[][][];
}

export interface Farmer {
  id: string;
  farmerCode: string;
  name: string;
  phone: string | null;
  village: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Plot {
  id: string;
  farmerId: string;
  plotCode: string;
  geojson: GeoJSONPolygon;
  areaHa: number;
  createdAt: string;
  updatedAt: string;
}

export interface FarmerWithPlots extends Farmer {
  plots: Plot[];
}

export interface Ticket {
  id: string;
  ticketCode: string;
  farmerId: string;
  plotId: string;
  weightKg: number;
  buyerName: string;
  moisturePct: number | null;
  notes: string | null;
  weighedAt: string;
  createdAt: string;
}

// Joined view used by the daily log screen; avoids a second lookup per row.
export interface TicketWithDetails extends Ticket {
  farmerCode: string;
  farmerName: string;
  plotCode: string;
}

export interface NewFarmerInput {
  farmerCode: string;
  name: string;
  phone?: string | null;
  village?: string | null;
}

export interface UpdateFarmerInput {
  farmerCode?: string;
  name?: string;
  phone?: string | null;
  village?: string | null;
}

export interface NewPlotInput {
  farmerId: string;
  plotCode: string;
  geojson: GeoJSONPolygon;
}

export interface UpdatePlotInput {
  plotCode?: string;
  geojson?: GeoJSONPolygon;
}

export interface NewTicketInput {
  farmerId: string;
  plotId: string;
  weightKg: number;
  buyerName: string;
  moisturePct?: number | null;
  notes?: string | null;
}

// All filter fields are optional; an empty filter returns every ticket.
export interface TicketFilter {
  day?: string;
  buyerName?: string;
  farmerId?: string;
}

// Raised when the plot-farmer invariant fails; distinct from generic DB errors
// so API routes can map it to a 409 instead of a 500.
export class PlotFarmerMismatchError extends Error {
  constructor(plotId: string, farmerId: string) {
    super(`plot ${plotId} does not belong to farmer ${farmerId}`);
    this.name = 'PlotFarmerMismatchError';
  }
}
