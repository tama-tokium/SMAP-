
export interface Customer {
  id: string;
  hubspotId?: string;
  name: string;
  address: string;
  phone?: string;
  tier?: string;
  salesPerson?: string;
  notes?: string;
  lat?: number;
  lng?: number;
  isGeocoded: boolean;
  selected?: boolean; // Added for routing selection
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  formattedAddress: string;
}

export interface GroundingLink {
  title: string;
  uri: string;
}

export interface AnalysisResponse {
  text: string;
  links: GroundingLink[];
}

// HubSpot configuration interface for API connection and property mapping
export interface HubSpotConfig {
  accessToken: string;
  propName: string;
  propAddress: string;
  propSSPerson: string;
  propTier: string;
}
