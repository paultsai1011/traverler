import type { LatLng } from "../types";

const NOMINATIM_BASE = "https://nominatim.openstreetmap.org";

export interface GeocodeResult {
  displayName: string;
  location: LatLng;
  /** [south, north, west, east] */
  boundingBox: [number, number, number, number];
}

let lastRequestAt = 0;
const MIN_INTERVAL_MS = 1100; // Nominatim usage policy: max ~1 req/sec

async function throttle() {
  const now = Date.now();
  const wait = lastRequestAt + MIN_INTERVAL_MS - now;
  if (wait > 0) {
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
  lastRequestAt = Date.now();
}

/**
 * Nominatim's parser chokes on the English "3 Chome-28-1" format that Google
 * Maps produces when sharing a Japanese address, and on a country name glued
 * directly onto the postal code (e.g. "901-2224日本") with no separator.
 * Strip/normalize both before searching — countrycodes=jp already scopes the
 * search to Japan so the trailing country name is redundant anyway.
 */
export function normalizeJapaneseAddress(query: string): string {
  return query
    .replace(/(\d+)\s*[Cc]home[\s-]*/g, "$1-")
    .replace(/[,\s]*(日本|Japan)\s*$/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

async function rawSearch(query: string): Promise<GeocodeResult[]> {
  await throttle();
  const url = new URL(`${NOMINATIM_BASE}/search`);
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("countrycodes", "jp");
  url.searchParams.set("limit", "5");
  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Nominatim search failed: ${res.status}`);
  }
  const data = await res.json();
  return (data as any[]).map((item) => ({
    displayName: item.display_name,
    location: { lat: parseFloat(item.lat), lng: parseFloat(item.lon) },
    boundingBox: item.boundingbox.map(Number) as [
      number,
      number,
      number,
      number,
    ],
  }));
}

export async function searchAddress(query: string): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const results = await rawSearch(trimmed);
  if (results.length > 0) return results;

  const normalized = normalizeJapaneseAddress(trimmed);
  if (normalized && normalized !== trimmed) {
    return rawSearch(normalized);
  }
  return results;
}

/** Derives a short label from a Nominatim display_name / name field. */
export function shortenPlaceName(displayName: string): string {
  return displayName.split(",")[0].trim();
}

export interface ReverseGeocodeResult {
  shortName: string;
  displayName: string;
}

/**
 * Looks up a short place name for a clicked map point, so manually-placed
 * pins get a sensible default label without the user having to type one.
 */
export async function reverseGeocode(
  location: LatLng
): Promise<ReverseGeocodeResult | null> {
  await throttle();
  const url = new URL(`${NOMINATIM_BASE}/reverse`);
  url.searchParams.set("lat", String(location.lat));
  url.searchParams.set("lon", String(location.lng));
  url.searchParams.set("format", "jsonv2");
  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return null;
  const data = await res.json();
  const displayName: string | undefined = data.display_name;
  if (!displayName) return null;
  const shortName = data.name || shortenPlaceName(displayName);
  return { shortName, displayName };
}
