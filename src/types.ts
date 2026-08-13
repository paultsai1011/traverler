export type SpotCategory =
  | "shrine_temple"
  | "museum"
  | "park"
  | "shopping"
  | "restaurant"
  | "viewpoint"
  | "other";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Spot {
  id: string;
  name: string;
  category: SpotCategory;
  location: LatLng;
  address?: string;
  stayMinutes: number;
  notes?: string;
}

export interface Accommodation {
  id: string;
  name: string;
  location: LatLng;
  address?: string;
}

export type TravelMode = "car" | "transit";

export interface DayTimelineEntry {
  id: string;
  kind: "accommodation" | "spot";
  label: string;
  location: LatLng;
  arrival: string;
  departure: string | null;
  travelFromPrevMinutes: number;
}

export interface Day {
  id: string;
  label: string;
  date?: string;
  startTime: string;
  endTime: string;
  startAccommodationId: string | null;
  endAccommodationId: string | null;
  spotIds: string[];
  travelMode: TravelMode;
  orderedSpotIds?: string[];
  computedTimeline?: DayTimelineEntry[];
}

export interface Trip {
  id: string;
  name: string;
  region?: string;
  spots: Spot[];
  accommodations: Accommodation[];
  days: Day[];
  createdAt: number;
  updatedAt: number;
}
