import type { AudienceTag, LatLng, SpotCategory } from "../types";
import { inferAudienceTags } from "../data/audienceTags";

// The public Overpass instances are shared/free and can be slow or briefly
// unavailable under load — try a couple of mirrors before giving up.
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

export interface OverpassSuggestion {
  osmId: string;
  name: string;
  location: LatLng;
  category: SpotCategory;
  audienceTags: AudienceTag[];
  /** Rough notability proxy from OSM tags (Wikipedia/Wikidata links, official
   * website, English name) — OSM has no real popularity/rating data, but
   * well-known attractions are much more likely to carry these than obscure
   * ones, so it's a usable signal for "which of these are worth ranking
   * first" rather than pure nearest-first. */
  popularity: number;
}

/** [south, north, west, east] */
export type BBox = [number, number, number, number];

const TAG_FILTERS = [
  '["tourism"~"attraction|museum|viewpoint|zoo|aquarium|theme_park|gallery"]',
  '["historic"~"castle|monument|memorial|fort|ruins"]',
  '["natural"="beach"]',
  '["leisure"="park"]',
  '["leisure"="playground"]',
  '["amenity"="place_of_worship"]',
];

function popularityScore(tags: Record<string, string>): number {
  let score = 0;
  if (tags.wikipedia) score += 3;
  if (tags.wikidata) score += 2;
  if (tags["wikipedia:ja"] || tags["wikipedia:zh"]) score += 1;
  if (tags.wikimedia_commons) score += 1;
  if (tags.website || tags["contact:website"]) score += 1;
  if (tags.name_en || tags["name:en"]) score += 1;
  if (tags.tourism === "attraction" || tags.tourism === "theme_park")
    score += 1;
  return score;
}

function categoryFromTags(tags: Record<string, string>): SpotCategory {
  if (tags.amenity === "place_of_worship") return "shrine_temple";
  if (tags.tourism === "museum" || tags.tourism === "gallery") return "museum";
  if (
    tags.natural === "beach" ||
    tags.leisure === "park" ||
    tags.leisure === "playground"
  )
    return "park";
  if (tags.tourism === "viewpoint" || tags.historic) return "viewpoint";
  return "other";
}

/** Keep Overpass queries fast/relevant by capping the search area to roughly
 * a same-day-trip radius, centered on the geocoded region. */
export function clampBBox(bbox: BBox, maxSpanDeg = 0.35): BBox {
  const [south, north, west, east] = bbox;
  const centerLat = (south + north) / 2;
  const centerLng = (west + east) / 2;
  const latSpan = Math.min(north - south, maxSpanDeg);
  const lngSpan = Math.min(east - west, maxSpanDeg);
  return [
    centerLat - latSpan / 2,
    centerLat + latSpan / 2,
    centerLng - lngSpan / 2,
    centerLng + lngSpan / 2,
  ];
}

async function queryEndpoint(
  endpoint: string,
  query: string,
  timeoutMs: number
): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      body: "data=" + encodeURIComponent(query),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Overpass request failed: ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchNearbyAttractions(
  bbox: BBox,
  limit = 40
): Promise<OverpassSuggestion[]> {
  const [south, north, west, east] = bbox;
  const bboxStr = `${south},${west},${north},${east}`;
  const clauses = TAG_FILTERS.map(
    (filter) => `node${filter}(${bboxStr});way${filter}(${bboxStr});`
  ).join("\n");
  const query = `[out:json][timeout:20];(${clauses});out center ${limit};`;

  let data: any = null;
  let lastError: unknown = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      data = await queryEndpoint(endpoint, query, 20000);
      break;
    } catch (e) {
      lastError = e;
    }
  }
  if (data === null) {
    throw lastError instanceof Error
      ? lastError
      : new Error("Overpass request failed");
  }

  const results: OverpassSuggestion[] = [];
  for (const el of data.elements ?? []) {
    const tags = el.tags ?? {};
    const name: string | undefined = tags.name;
    if (!name) continue;
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (lat == null || lng == null) continue;
    results.push({
      osmId: `${el.type}/${el.id}`,
      name,
      location: { lat, lng },
      category: categoryFromTags(tags),
      audienceTags: inferAudienceTags(tags),
      popularity: popularityScore(tags),
    });
  }
  return results;
}
