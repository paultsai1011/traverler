export type SpotCategory =
  | "shrine_temple"
  | "museum"
  | "park"
  | "shopping"
  | "restaurant"
  | "viewpoint"
  | "other";

/** Estimated suitability, inferred from OSM tags — not real crowd data. */
export type AudienceTag = "toddler" | "kids" | "couple" | "family";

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
  audienceTags?: AudienceTag[];
}

export interface Accommodation {
  id: string;
  name: string;
  location: LatLng;
  address?: string;
  /** Marks entries used as flight in/out points (e.g. 關西國際機場) so they
   * can be picked as a day's start/end just like a hotel, and offered as
   * sensible defaults for the first/last day of a trip. */
  isAirport?: boolean;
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
