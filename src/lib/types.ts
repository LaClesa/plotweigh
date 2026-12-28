export interface GeoJSONPolygon {
  type: 'Polygon';
  coordinates: number[][][];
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

export interface Farmer {
  id: string;
  code: string;
  name: string;
  phone: string | null;
  village: string | null;
  plots: Plot[];
  createdAt: string;
  updatedAt: string;
}

export interface Ticket {
  id: string;
  ticketCode: string;
  farmerId: string;
  plotId: string;
  weightKg: number;
  buyer: string;
  notes: string | null;
  weighedAt: string;
  createdAt: string;
}

// Joined view used by the daily log screen; avoids a second lookup per row.
export interface TicketWithDetails extends Ticket {
  farmerCode: string;
  farmerName: string;
  plotLabel: string;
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
  buyer: string;
  weighedAt?: string;
  notes?: string | null;
}

// All filter fields are optional; an empty filter returns every ticket.
export interface TicketFilter {
  day?: string;
  buyer?: string;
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
