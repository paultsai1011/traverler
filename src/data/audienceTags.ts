import type { AudienceTag } from "../types";

export const AUDIENCE_LABELS: Record<AudienceTag, string> = {
  toddler: "👶 親子（1-3歲）",
  kids: "🧒 親子（4-6歲）",
  couple: "💑 情侶",
  family: "👨‍👩‍👧‍👦 家庭",
};

export const AUDIENCE_ORDER: AudienceTag[] = [
  "toddler",
  "kids",
  "couple",
  "family",
];

/**
 * Estimates who a place suits, purely from its OSM tags — OpenStreetMap has
 * no real "family-friendly" / "romantic" ratings, so this is a heuristic
 * (playgrounds → toddlers, viewpoints/shrines → couples, etc.), not curated
 * data. Good enough to filter suggestions with, not a guarantee.
 */
export function inferAudienceTags(tags: Record<string, string>): AudienceTag[] {
  const result = new Set<AudienceTag>();
  const { tourism, leisure, natural, historic, amenity } = tags;

  if (leisure === "playground") {
    result.add("toddler");
    result.add("kids");
    result.add("family");
  }
  if (tourism === "zoo" || tourism === "aquarium") {
    result.add("toddler");
    result.add("kids");
    result.add("family");
  }
  if (tourism === "theme_park") {
    result.add("kids");
    result.add("family");
  }
  if (leisure === "park" || natural === "beach") {
    result.add("toddler");
    result.add("kids");
    result.add("family");
    result.add("couple");
  }
  if (tourism === "viewpoint") {
    result.add("couple");
    result.add("family");
  }
  if (amenity === "place_of_worship") {
    result.add("couple");
    result.add("family");
  }
  if (historic) {
    result.add("family");
    result.add("couple");
  }
  if (tourism === "museum" || tourism === "gallery") {
    result.add("kids");
    result.add("family");
    result.add("couple");
  }
  if (result.size === 0) {
    // tourism=attraction or anything else unclassified: assume broadly fine.
    result.add("family");
  }
  return Array.from(result);
}
