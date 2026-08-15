import { useState } from "react";
import type { AudienceTag, LatLng, Spot } from "../types";
import { createId } from "../storage/db";
import { searchAddress } from "../routing/geocode";
import { clampBBox, fetchNearbyAttractions, type OverpassSuggestion } from "../routing/overpass";
import { haversineMeters } from "../routing/osrm";
import { CATEGORY_LABELS, DEFAULT_STAY_MINUTES } from "../data/defaultDurations";
import { AUDIENCE_LABELS, AUDIENCE_ORDER } from "../data/audienceTags";

interface SuggestSpotsProps {
  existingSpots: Spot[];
  selectedSpotIds: string[];
  centerHint?: LatLng;
  onToggleSuggestion: (spot: Spot, checked: boolean) => void;
}

const DEDUPE_RADIUS_METERS = 150;

export default function SuggestSpots({
  existingSpots,
  selectedSpotIds,
  centerHint,
  onToggleSuggestion,
}: SuggestSpotsProps) {
  const [region, setRegion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<OverpassSuggestion[]>([]);
  const [audienceFilters, setAudienceFilters] = useState<Set<AudienceTag>>(
    new Set()
  );
  // Remembers the Spot id created the first time each suggestion is checked,
  // so re-checking/unchecking it toggles the same spot instead of creating
  // duplicates in the trip's spot pool.
  const [createdIds, setCreatedIds] = useState<Record<string, string>>({});

  async function handleSearch() {
    if (!region.trim()) return;
    setLoading(true);
    setError(null);
    setSuggestions([]);
    try {
      const geocoded = await searchAddress(region);
      if (geocoded.length === 0) {
        setError("找不到這個地區，請試試更明確的地名（例如：宜野灣市）");
        return;
      }
      const place = geocoded[0];
      const bbox = clampBBox(place.boundingBox);
      const pois = await fetchNearbyAttractions(bbox);

      const nonDuplicate = pois.filter(
        (poi) =>
          !existingSpots.some(
            (spot) =>
              haversineMeters(spot.location, poi.location) <
              DEDUPE_RADIUS_METERS
          )
      );

      // Most notable first (Wikipedia/Wikidata links etc. — see popularity
      // comment in overpass.ts), falling back to nearest-first for spots
      // with the same score, which in practice is most of them.
      const center = centerHint ?? place.location;
      nonDuplicate.sort((a, b) => {
        if (b.popularity !== a.popularity) return b.popularity - a.popularity;
        return (
          haversineMeters(center, a.location) -
          haversineMeters(center, b.location)
        );
      });

      if (nonDuplicate.length === 0) {
        setError("這個地區沒有找到新的建議景點（可能都已經在你的清單中了）");
        return;
      }

      setSuggestions(nonDuplicate);
    } catch {
      setError("搜尋失敗，請稍後再試");
    } finally {
      setLoading(false);
    }
  }

  function isChecked(suggestion: OverpassSuggestion): boolean {
    const spotId = createdIds[suggestion.osmId];
    return spotId ? selectedSpotIds.includes(spotId) : false;
  }

  function handleToggle(suggestion: OverpassSuggestion, checked: boolean) {
    let spotId = createdIds[suggestion.osmId];
    if (!spotId) {
      spotId = createId();
      setCreatedIds((prev) => ({ ...prev, [suggestion.osmId]: spotId! }));
    }
    const spot: Spot = {
      id: spotId,
      name: suggestion.name,
      category: suggestion.category,
      location: suggestion.location,
      stayMinutes: DEFAULT_STAY_MINUTES[suggestion.category],
      audienceTags: suggestion.audienceTags,
    };
    onToggleSuggestion(spot, checked);
  }

  function toggleAudienceFilter(tag: AudienceTag) {
    setAudienceFilters((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  }

  const visibleSuggestions =
    audienceFilters.size === 0
      ? suggestions
      : suggestions.filter((s) =>
          s.audienceTags.some((t) => audienceFilters.has(t))
        );

  return (
    <div className="suggest-spots">
      <h4>自動建議景點</h4>
      <p className="muted">
        輸入想去的地區，自動從地圖資料庫找附近的景點建議 ·
        勾選後會立即加入今天的行程（已在清單中的景點不會重複建議）
      </p>
      <div className="form-row">
        <input
          type="text"
          placeholder="旅遊地區（例如：宜野灣市、京都嵐山）"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSearch();
            }
          }}
        />
        <button type="button" onClick={handleSearch} disabled={loading}>
          {loading ? "搜尋中…" : "搜尋建議景點"}
        </button>
      </div>
      {error && <p className="hint-error">{error}</p>}

      {suggestions.length > 0 && (
        <>
          <div className="audience-filter-row">
            {AUDIENCE_ORDER.map((tag) => (
              <button
                key={tag}
                type="button"
                className={
                  audienceFilters.has(tag) ? "chip active" : "chip"
                }
                onClick={() => toggleAudienceFilter(tag)}
              >
                {AUDIENCE_LABELS[tag]}
              </button>
            ))}
          </div>
          <p className="muted audience-disclaimer">
            預設由推估的知名度排序（🌟 表示有維基百科等資料佐證，僅供參考）·
            適合對象是根據景點類型推算（例如遊樂場→親子、觀景點→情侶），僅供參考
          </p>
          <ul className="checkbox-list suggestion-list">
            {visibleSuggestions.map((s) => (
              <li key={s.osmId}>
                <label>
                  <input
                    type="checkbox"
                    checked={isChecked(s)}
                    onChange={(e) => handleToggle(s, e.target.checked)}
                  />
                  {s.popularity >= 3 ? "🌟 " : ""}
                  {s.name}
                  <span className="muted">
                    {" "}
                    · {CATEGORY_LABELS[s.category]}
                    {centerHint &&
                      ` · 距住宿約 ${(
                        haversineMeters(centerHint, s.location) / 1000
                      ).toFixed(1)} km`}
                  </span>
                  <span className="audience-badges">
                    {s.audienceTags.map((t) => (
                      <span key={t} className="audience-badge">
                        {AUDIENCE_LABELS[t].split(" ")[0]}
                      </span>
                    ))}
                  </span>
                </label>
              </li>
            ))}
            {visibleSuggestions.length === 0 && (
              <li className="muted">沒有符合篩選條件的建議景點</li>
            )}
          </ul>
        </>
      )}
    </div>
  );
}
